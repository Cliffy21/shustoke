from pydantic import BaseModel, ConfigDict, Field


class ProductUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    stock: int | None = Field(default=None, ge=0, le=1_000_000)
    price_cents: int | None = Field(default=None, alias="priceCents", ge=1, le=10_000_000)
    active: bool | None = None

    def changes(self) -> dict[str, int | bool]:
        changes = self.model_dump(exclude_unset=True, by_alias=False)
        if not changes:
            raise ValueError("At least one product field must be updated")
        if any(value is None for value in changes.values()):
            raise ValueError("Product fields cannot be null")
        return changes
