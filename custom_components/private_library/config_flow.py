"""Set up Private Bibliothek from Home Assistant's integration picker."""

from homeassistant import config_entries

from . import DOMAIN


class PrivateLibraryConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Configure one shared library per Home Assistant instance."""

    VERSION = 1

    async def async_step_user(self, user_input=None):
        """Show a confirmation before creating the shared library entry."""
        self._async_abort_entries_match({})
        if user_input is not None:
            return self.async_create_entry(title="Private Bibliothek", data={})
        return self.async_show_form(step_id="user")
