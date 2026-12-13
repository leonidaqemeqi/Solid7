"""Business dates are Turin dates (Europe/Rome), whatever the server's time zone."""
from datetime import datetime, timedelta, timezone


def to_turin(moment):
    """Naive Turin wall-clock time of an aware datetime, to the second."""
    # EU clocks change at 01:00 UTC on the last Sunday in March and October.
    utc = moment.astimezone(timezone.utc)
    def transition(month):
        last = datetime(utc.year, month, 31, 1, tzinfo=timezone.utc)
        return last - timedelta(days=(last.weekday()+1)%7)
    return (utc+timedelta(hours=2 if transition(3)<=utc<transition(10) else 1)).replace(tzinfo=None, microsecond=0)


def turin_now():
    """Naive Turin wall-clock time, to the second."""
    return to_turin(datetime.now(timezone.utc))


def turin_today():
    return turin_now().date()
