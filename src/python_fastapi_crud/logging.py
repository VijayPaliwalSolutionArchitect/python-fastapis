import logging
from enum import StrEnum


LOG_FORMAT = "%(asctime)s %(levelname)s %(message)s"
LOG_FORMAT_DEBUG = "%(levelname)s:%(message)s:%(pathname)s:%(funcName)s:%(lineno)d"


class LogLevels(StrEnum):
    info = "INFO"
    warn = "WARNING"
    error = "ERROR"
    debug = "DEBUG"


def configure_logging(log_level: str | LogLevels = LogLevels.info) -> None:
    normalized_level = str(log_level).upper()
    if normalized_level == "WARN":
        normalized_level = LogLevels.warn.value

    try:
        level = LogLevels(normalized_level)
    except ValueError as exc:
        valid_levels = ", ".join(item.value for item in LogLevels)
        raise ValueError(
            f"Invalid log level {log_level!r}; use one of: {valid_levels}"
        ) from exc

    logging.basicConfig(
        level=level.value,
        format=LOG_FORMAT_DEBUG if level is LogLevels.debug else LOG_FORMAT,
        force=True,
    )
