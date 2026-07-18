from unittest.mock import patch

from django.core.management import call_command
from django.db.utils import OperationalError
from psycopg2 import OperationalError as Psycopg2Error


@patch("api.management.commands.wait_for_db.time.sleep")
@patch("api.management.commands.wait_for_db.Command.check")
def test_wait_for_db_immediate_success(mock_check, mock_sleep):
    call_command("wait_for_db")

    mock_check.assert_called_once_with(databases=["default"])
    mock_sleep.assert_not_called()


@patch("api.management.commands.wait_for_db.time.sleep")
@patch("api.management.commands.wait_for_db.Command.check")
def test_wait_for_db_retries_on_operational_error(mock_check, mock_sleep):
    mock_check.side_effect = [OperationalError("Database unavailable"), None]

    call_command("wait_for_db")

    assert mock_check.call_count == 2
    mock_sleep.assert_called_once_with(1)


@patch("api.management.commands.wait_for_db.time.sleep")
@patch("api.management.commands.wait_for_db.Command.check")
def test_wait_for_db_retries_on_psycopg2_error(mock_check, mock_sleep):
    mock_check.side_effect = [Psycopg2Error("Connection refused"), None]

    call_command("wait_for_db")

    assert mock_check.call_count == 2
    mock_sleep.assert_called_once_with(1)


@patch("api.management.commands.wait_for_db.time.sleep")
@patch("api.management.commands.wait_for_db.Command.check")
def test_wait_for_db_multiple_retries(mock_check, mock_sleep):
    mock_check.side_effect = [
        OperationalError("attempt 1"),
        OperationalError("attempt 2"),
        OperationalError("attempt 3"),
        None,
    ]

    call_command("wait_for_db")

    assert mock_check.call_count == 4
    assert mock_sleep.call_count == 3
    mock_sleep.assert_called_with(1)


@patch("api.management.commands.wait_for_db.Command.check")
def test_wait_for_db_outputs_success_message(mock_check, capsys):
    call_command("wait_for_db")

    output = capsys.readouterr().out
    assert "Waiting for database..." in output
    assert "Database available!" in output
