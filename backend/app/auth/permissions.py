"""Role-based permissions. Single source of truth for API checks and for the frontend,
which receives the caller's capabilities from /api/v1/auth/me."""

from enum import StrEnum


class Capability(StrEnum):
    VIEW_REPORTS = "view_reports"
    USE_AI = "use_ai"
    EXPORT = "export"
    SHARE = "share"
    EDIT_REPORTS = "edit_reports"
    CUSTOM_METRICS = "custom_metrics"
    PUBLISH = "publish"
    MANAGE_ACTIVATION = "manage_activation"
    VIEW_AUDIT_LOG = "view_audit_log"
    MANAGE_SETTINGS = "manage_settings"


_VIEWER = {Capability.VIEW_REPORTS, Capability.USE_AI, Capability.EXPORT, Capability.SHARE}

ROLE_CAPABILITIES: dict[str, set[Capability]] = {
    "brand_viewer": set(_VIEWER),
    "analytics_consultant": _VIEWER
    | {Capability.EDIT_REPORTS, Capability.CUSTOM_METRICS, Capability.PUBLISH},
    "activation_operator": _VIEWER | {Capability.MANAGE_ACTIVATION, Capability.VIEW_AUDIT_LOG},
    "administrator": set(Capability),
}

ROLE_LABELS = {
    "brand_viewer": "Brand Viewer",
    "analytics_consultant": "Analytics Consultant",
    "activation_operator": "Activation Operator",
    "administrator": "Administrator",
}


def capabilities_for(role: str) -> set[Capability]:
    return ROLE_CAPABILITIES.get(role, set())
