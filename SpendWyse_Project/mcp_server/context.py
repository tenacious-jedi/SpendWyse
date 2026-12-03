"""Shared plumbing for the MCP tools: a cached Flask app, an app-context
helper, and the rule for resolving which SpendWyse user a tool acts on.

The MCP tools call the very same service layer the REST API uses (models, the
Plaid client, sync_service, the Stripe client). To do that they need a Flask
application context, which is what `app_context()` below provides.
"""

import os
from contextlib import contextmanager
from functools import lru_cache

from app import create_app
from app.extensions import db
from app.models.user import User


# Env var naming the SpendWyse account the MCP server acts on by default.
# Any tool can override it per call with a `user_email` argument.
DEFAULT_USER_ENV = "SPENDWYSE_MCP_USER_EMAIL"


class ToolError(Exception):
    """Raised for an expected, user-facing failure (bad input, missing user,
    unconfigured integration). The server turns it into a clean tool error
    rather than a stack trace.
    """


@lru_cache(maxsize=1)
def get_app():
    """Build the Flask app once and reuse it across tool calls."""
    return create_app()


@contextmanager
def app_context():
    """Run a block inside the Flask app context so models and the DB session
    are usable. Rolls back a leftover/failed session on the way out so one bad
    call never leaves a poisoned session for the next.
    """
    with get_app().app_context():
        try:
            yield
        except Exception:
            db.session.rollback()
            raise
        finally:
            db.session.remove()


def resolve_user(user_email: str | None) -> User:
    """Find the user a tool should act on: the explicit `user_email` argument
    if given, otherwise the account named by SPENDWYSE_MCP_USER_EMAIL. Must be
    called inside an app context.
    """
    email = (user_email or os.getenv(DEFAULT_USER_ENV, "")).strip().lower()
    if not email:
        raise ToolError(
            "No user specified. Pass user_email, or set the "
            f"{DEFAULT_USER_ENV} environment variable."
        )

    user = User.query.filter_by(email=email).first()
    if not user:
        raise ToolError(f"No SpendWyse user found for email {email!r}.")
    return user
