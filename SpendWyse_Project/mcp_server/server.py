"""SpendWyse MCP server.

Run with:  python -m mcp_server.server   (from the SpendWyse_Project directory)

Each tool runs inside a Flask app context and calls the same service layer the
REST API does, so there is one source of truth for Plaid and Stripe behavior.
Tools act on the user named by SPENDWYSE_MCP_USER_EMAIL unless a call passes an
explicit user_email.
"""

import plaid
from plaid.model.accounts_get_request import AccountsGetRequest
from plaid.model.country_code import CountryCode
from plaid.model.link_token_create_request import LinkTokenCreateRequest
from plaid.model.link_token_create_request_user import LinkTokenCreateRequestUser
from plaid.model.products import Products

from mcp.server.mcpserver import MCPServer

from app.extensions import db
from app.models.plaid_item import PlaidItem
from app.models.subscription import Subscription
from app.plaid.plaid_client import get_plaid_client
from app.plaid.sync_service import sync_item
from app.subscriptions.stripe_client import (
    cancel_subscription_at_period_end,
    create_checkout_session,
    create_portal_session,
)
from flask import current_app

from .context import ToolError, app_context, resolve_user

mcp = MCPServer("spendwyse")


# Maps the plan a caller asks for to the config key holding its Stripe price id.
# Mirrors PLAN_TO_PRICE_KEY in app/subscriptions/routes.py.
PLAN_TO_PRICE_KEY = {
    "individual_monthly": "STRIPE_PRICE_INDIVIDUAL_MONTHLY",
    "individual_yearly": "STRIPE_PRICE_INDIVIDUAL_YEARLY",
    "team": "STRIPE_PRICE_TEAM",
}


def _plaid_error(exc: plaid.ApiException) -> ToolError:
    """Wrap a Plaid API exception as a user-facing tool error, surfacing the
    JSON body Plaid returns (which carries error_code) the way the routes do.
    """
    return ToolError(f"Plaid API error: {getattr(exc, 'body', None)}")


# --- Plaid ---


@mcp.tool()
def plaid_list_items(user_email: str | None = None) -> dict:
    """List the user's linked bank connections (Plaid items), including their
    institution name and whether each is still active. Read-only.
    """
    try:
        with app_context():
            user = resolve_user(user_email)
            items = (
                PlaidItem.query.filter_by(user_id=user.id)
                .order_by(PlaidItem.created_at.desc())
                .all()
            )
            return {"items": [item.to_dict() for item in items]}
    except ToolError as exc:
        return {"error": str(exc)}


@mcp.tool()
def plaid_list_accounts(user_email: str | None = None) -> dict:
    """List the individual bank accounts across all of the user's active Plaid
    items (name, mask, type, institution). Read-only. A bank that errors (e.g.
    needs re-authentication) is reported under `errors` without blocking the
    rest.
    """
    try:
        with app_context():
            user = resolve_user(user_email)
            items = PlaidItem.query.filter_by(user_id=user.id, is_active=True).all()

            accounts: list[dict] = []
            errors: list[dict] = []
            for item in items:
                try:
                    resp = get_plaid_client().accounts_get(
                        AccountsGetRequest(access_token=item.access_token)
                    )
                except plaid.ApiException as exc:
                    errors.append(
                        {
                            "plaid_item_id": item.id,
                            "institution_name": item.institution_name,
                            "details": getattr(exc, "body", None),
                        }
                    )
                    continue

                for acct in resp.accounts:
                    accounts.append(
                        {
                            "account_id": acct.account_id,
                            "name": acct.name,
                            "mask": acct.mask,
                            "type": str(acct.type),
                            "subtype": str(acct.subtype) if acct.subtype else None,
                            "institution_name": item.institution_name,
                            "plaid_item_id": item.id,
                        }
                    )

            return {"accounts": accounts, "errors": errors}
    except ToolError as exc:
        return {"error": str(exc)}


@mcp.tool()
def plaid_create_link_token(user_email: str | None = None) -> dict:
    """Create a short-lived Plaid Link token for the user. The token is what a
    client hands to Plaid Link to start the bank-connection flow; the resulting
    public_token is then exchanged server-side. Does not itself link anything.
    """
    try:
        with app_context():
            user = resolve_user(user_email)
            try:
                req = LinkTokenCreateRequest(
                    user=LinkTokenCreateRequestUser(client_user_id=str(user.id)),
                    client_name="SpendWyse",
                    products=[Products("transactions")],
                    country_codes=[CountryCode("US")],
                    language="en",
                )
                resp = get_plaid_client().link_token_create(req)
            except plaid.ApiException as exc:
                raise _plaid_error(exc)

            return {
                "link_token": resp.link_token,
                "expiration": resp.expiration.isoformat(),
            }
    except ToolError as exc:
        return {"error": str(exc)}


@mcp.tool()
def plaid_sync_transactions(user_email: str | None = None) -> dict:
    """Pull the latest transactions from every active bank the user has linked,
    auto-tagging them against the user's rules. This WRITES to the database
    (adds/updates transactions). Returns a per-bank summary of what changed.
    """
    try:
        with app_context():
            user = resolve_user(user_email)
            items = PlaidItem.query.filter_by(user_id=user.id, is_active=True).all()
            if not items:
                return {"synced": [], "message": "no linked banks"}

            results: list[dict] = []
            for item in items:
                try:
                    results.append(sync_item(item))
                except plaid.ApiException as exc:
                    db.session.rollback()
                    results.append(
                        {
                            "plaid_item_id": item.id,
                            "error": "plaid api error",
                            "details": getattr(exc, "body", None),
                        }
                    )
            return {"synced": results}
    except ToolError as exc:
        return {"error": str(exc)}


# --- Stripe ---


@mcp.tool()
def stripe_get_subscription(user_email: str | None = None) -> dict:
    """Get the user's current plan tier, trial end date, and Stripe
    subscription details (if any). Read-only.
    """
    try:
        with app_context():
            user = resolve_user(user_email)
            sub = Subscription.query.filter_by(user_id=user.id).first()
            return {
                "tier": user.effective_tier.value,
                "trial_ends_at": (
                    user.trial_ends_at.isoformat() if user.trial_ends_at else None
                ),
                "subscription": sub.to_dict() if sub else None,
            }
    except ToolError as exc:
        return {"error": str(exc)}


@mcp.tool()
def stripe_create_checkout_session(plan: str, user_email: str | None = None) -> dict:
    """Create a Stripe Checkout session so the user can subscribe to a paid
    plan, and return its URL. `plan` must be one of: individual_monthly,
    individual_yearly, team.
    """
    try:
        with app_context():
            user = resolve_user(user_email)

            if plan not in PLAN_TO_PRICE_KEY:
                raise ToolError(
                    f"plan must be one of: {', '.join(PLAN_TO_PRICE_KEY)}"
                )
            if not user.stripe_customer_id:
                raise ToolError("Stripe customer not set up for this account.")

            price_id = current_app.config.get(PLAN_TO_PRICE_KEY[plan], "")
            if not price_id:
                raise ToolError(f"The {plan} plan is not configured yet.")

            checkout_url = create_checkout_session(
                customer_id=user.stripe_customer_id,
                price_id=price_id,
                success_url=current_app.config["STRIPE_SUCCESS_URL"],
                cancel_url=current_app.config["STRIPE_CANCEL_URL"],
            )
            return {"checkout_url": checkout_url}
    except ToolError as exc:
        return {"error": str(exc)}


@mcp.tool()
def stripe_create_portal_session(user_email: str | None = None) -> dict:
    """Create a Stripe Customer Portal session (where the user manages payment
    methods, invoices, and cancellation) and return its URL.
    """
    try:
        with app_context():
            user = resolve_user(user_email)
            if not user.stripe_customer_id:
                raise ToolError("No billing account found for this user.")

            portal_url = create_portal_session(
                customer_id=user.stripe_customer_id,
                return_url=current_app.config["STRIPE_CANCEL_URL"],
            )
            return {"portal_url": portal_url}
    except ToolError as exc:
        return {"error": str(exc)}


@mcp.tool()
def stripe_cancel_subscription(user_email: str | None = None) -> dict:
    """Schedule the user's active subscription to cancel at the end of the
    current billing period. This WRITES to Stripe and the database. Reversible
    via the customer portal before the period ends.
    """
    try:
        with app_context():
            user = resolve_user(user_email)
            sub = Subscription.query.filter_by(user_id=user.id).first()
            if not sub or not sub.stripe_subscription_id:
                raise ToolError("No active subscription found.")

            cancel_subscription_at_period_end(sub.stripe_subscription_id)
            sub.cancel_at_period_end = True
            db.session.commit()
            return {
                "message": "subscription will cancel at end of billing period",
                "current_period_end": (
                    sub.current_period_end.isoformat()
                    if sub.current_period_end
                    else None
                ),
            }
    except ToolError as exc:
        return {"error": str(exc)}


if __name__ == "__main__":
    mcp.run(transport="stdio")
