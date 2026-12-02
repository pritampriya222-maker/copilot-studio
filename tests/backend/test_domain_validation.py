import pytest
from app.domain.enums import PublicationStatus, DataClassification, SharingPolicy
from app.domain.permissions import Permissions

def test_enums_defined_correctly():
    assert PublicationStatus.Draft == "Draft"
    assert PublicationStatus.Published == "Published"
    assert DataClassification.Internal == "Internal"
    assert SharingPolicy.OrganizationWide == "OrganizationWide"

def test_permissions_canonical_list():
    assert len(Permissions.All) == 24
    codes = [p[0] for p in Permissions.All]
    assert Permissions.AgentsRead in codes
    assert Permissions.AgentsReadAll in codes
    assert Permissions.TranscriptsUnmaskPii in codes
