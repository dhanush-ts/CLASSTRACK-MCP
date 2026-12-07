from . import academics, account, admin, campus, coursework, files

MODULES = [account, academics, coursework, files, campus, admin]


def register_all(mcp, svc, api) -> None:
    for module in MODULES:
        module.register(mcp, svc, api)
