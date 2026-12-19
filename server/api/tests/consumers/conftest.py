import pytest
from channels.db import database_sync_to_async


@database_sync_to_async
def _close_db_connections():
    from django.db import connections

    connections.close_all()


@pytest.fixture(autouse=True)
async def close_db_connections_after_test():
    """Close DB connections opened by ``database_sync_to_async`` worker threads.

    Async tests run ORM calls through Channels' thread-sensitive executor. Django
    opens one connection per thread and does not close it when the test ends, so
    PostgreSQL still sees a live session when pytest-django tries to drop the
    test database. Running ``close_all`` through ``database_sync_to_async`` hits
    the same thread that owns those connections.
    """
    yield
    await _close_db_connections()
