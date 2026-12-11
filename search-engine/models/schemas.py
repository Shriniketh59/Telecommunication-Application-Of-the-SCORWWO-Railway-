"""Response models. Only fields approved for public display are exposed."""

from typing import Literal

from pydantic import BaseModel, Field

MatchType = Literal["exact", "prefix", "partial", "name"]


class LandlineResult(BaseModel):
    landline_number: str = Field(serialization_alias="landlineNumber")
    department: str
    office_name: str = Field(serialization_alias="officeName")
    railway_division: str = Field(serialization_alias="railwayDivision")
    location: str
    section: str | None = None
    operational_status: Literal["ACTIVE", "INACTIVE"] = Field(serialization_alias="operationalStatus")
    latitude: float | None = None
    longitude: float | None = None
    match_type: MatchType = Field(serialization_alias="matchType")


class SearchResponse(BaseModel):
    query: str
    normalized_query: str = Field(serialization_alias="normalizedQuery")
    exact_match: bool = Field(serialization_alias="exactMatch")
    total: int
    page: int
    page_size: int = Field(serialization_alias="pageSize")
    total_pages: int = Field(serialization_alias="totalPages")
    took_ms: float = Field(serialization_alias="tookMs")
    results: list[LandlineResult]


class Suggestion(BaseModel):
    landline_number: str = Field(serialization_alias="landlineNumber")
    office_name: str = Field(serialization_alias="officeName")
    railway_division: str = Field(serialization_alias="railwayDivision")


class SuggestResponse(BaseModel):
    query: str
    suggestions: list[Suggestion]


class HealthResponse(BaseModel):
    status: str
    database: str
