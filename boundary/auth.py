"""OAuth 2.0 client-credentials for the external boundary.

Salesforce calls this boundary through a Named Credential + External Credential, so the
secret never appears in Apex or in a prompt. Tokens are short-lived, HMAC-signed, and
scoped (mdm.read, warehouse.read). Swap this module for your IdP in production.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import time

from fastapi import Form, Header, HTTPException

SIGNING_KEY = os.environ.get("BOUNDARY_SIGNING_KEY", "dev-only-signing-key-change-me").encode()
CLIENTS = {
    # client_id: (client_secret, allowed scopes)
    os.environ.get("BOUNDARY_CLIENT_ID", "trustgate-demo"):
        (os.environ.get("BOUNDARY_CLIENT_SECRET", "demo-secret"), {"mdm.read", "warehouse.read", "context.read"}),
}
TTL_SECONDS = 900


def _b64(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def issue(client_id: str, scopes: set[str], ttl: int = TTL_SECONDS) -> str:
    claims = {"sub": client_id, "scope": " ".join(sorted(scopes)), "exp": int(time.time()) + ttl}
    body = _b64(json.dumps(claims, separators=(",", ":")).encode())
    sig = _b64(hmac.new(SIGNING_KEY, body.encode(), hashlib.sha256).digest())
    return f"{body}.{sig}"


def verify(token: str, scope: str) -> dict:
    try:
        body, sig = token.split(".")
    except ValueError:
        raise HTTPException(401, "malformed token")
    good = _b64(hmac.new(SIGNING_KEY, body.encode(), hashlib.sha256).digest())
    if not hmac.compare_digest(sig, good):
        raise HTTPException(401, "bad signature")
    claims = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
    if claims["exp"] < time.time():
        raise HTTPException(401, "token expired")
    if scope not in claims["scope"].split():
        raise HTTPException(403, f"token lacks scope {scope}")
    return claims


def token_endpoint(grant_type: str = Form(...), client_id: str = Form(...),
                   client_secret: str = Form(...), scope: str = Form("mdm.read warehouse.read")):
    if grant_type != "client_credentials":
        raise HTTPException(400, "unsupported_grant_type")
    known = CLIENTS.get(client_id)
    if not known or not hmac.compare_digest(known[0], client_secret):
        raise HTTPException(401, "invalid_client")
    granted = set(scope.split()) & known[1]
    return {"access_token": issue(client_id, granted), "token_type": "Bearer",
            "expires_in": TTL_SECONDS, "scope": " ".join(sorted(granted))}


def require(scope: str):
    def dep(authorization: str = Header(default="")):
        if not authorization.startswith("Bearer "):
            raise HTTPException(401, "missing bearer token")
        return verify(authorization[7:], scope)
    return dep


if __name__ == "__main__":
    # Mint a token for a Salesforce External Credential principal:
    #   BOUNDARY_SIGNING_KEY=... python -m boundary.auth context.read 30
    import sys
    scope = sys.argv[1] if len(sys.argv) > 1 else "context.read"
    days = int(sys.argv[2]) if len(sys.argv) > 2 else 30
    print(issue("salesforce-org", {scope}, ttl=days * 86400))
