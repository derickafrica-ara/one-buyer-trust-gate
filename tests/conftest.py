import socket
import threading
import time

import pytest
import uvicorn


def _free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    return port


@pytest.fixture(scope="session", autouse=True)
def live_server():
    """Run the real HTTP boundary so tests cross it exactly as the demo does."""
    from trustgate import context
    from trustgate.server import app

    port = _free_port()
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=port, log_level="warning"))
    t = threading.Thread(target=server.run, daemon=True)
    t.start()
    for _ in range(100):
        if server.started:
            break
        time.sleep(0.05)
    context.BOUNDARY_URL = f"http://127.0.0.1:{port}"
    context._token_cache.clear()
    yield context.BOUNDARY_URL
    server.should_exit = True
