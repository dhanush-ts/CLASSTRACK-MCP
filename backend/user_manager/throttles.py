"""Rate limits for password endpoints.

Why not plain per-IP throttling? A whole college often sits behind ONE public IP
(campus NAT). A per-IP limit of 10/minute would lock out every student the moment
a class logs in together. We key the counter on IP + the account being tried:
guessing one account's password is slowed down, everyone else is unaffected.
Rate is configured by LOGIN_RATE_LIMIT in .env (default 10/minute).
"""

from rest_framework.throttling import SimpleRateThrottle


class LoginRateThrottle(SimpleRateThrottle):
    scope = "login"

    def get_cache_key(self, request, view):
        account = f"{request.data.get('user_type', '')}:{request.data.get('id', '')}"
        return self.cache_format % {"scope": self.scope, "ident": f"{self.get_ident(request)}|{account}"}


class PasswordChangeRateThrottle(SimpleRateThrottle):
    scope = "login"

    def get_cache_key(self, request, view):
        user = request.user
        account = f"{getattr(user, 'user_type', '')}:{getattr(user, 'pk', '')}"
        return self.cache_format % {"scope": self.scope, "ident": f"pw|{account}"}
