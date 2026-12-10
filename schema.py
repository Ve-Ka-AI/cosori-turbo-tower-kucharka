from typing import Literal
from pydantic import BaseModel, Field

class BasketSetting(BaseModel):
    basket: Literal["spodni_6_5l_dual_blaze", "horni_4_3l", "oba_match"]
    program: Literal["Air Fry", "Roast", "Grill", "Bake", "Reheat", "Dry", "Proof"]
    temp_c: int = Field(ge=30, le=230, description="Teplota v °C zaokrouhlená na kroky po 5 °C (max 230 °C).")
    time_min: int = Field(ge=1, le=1440)
    use_rack: bool = Field(description="True, pokud se ve spodním koši použije kovový grilovací rošt (2 patra nebo přiblížení k horní spirále).")
    shake_or_flip: bool = Field(description="Ve spodním Dual Blaze koši pro 1 vrstvu vždy False; True jen u plného koše hranolek nebo v horním koši.")

class Ingredient(BaseModel):
    group_cs: str | None = Field(default=None, description="Název podskupiny (např. 'Marináda', 'Těstíčko'), jinak None.")
    name_cs: str = Field(description="Český kulinářský název suroviny.")
    amount: float | None = Field(default=None, description="Číselné množství pro původní počet porcí (base_servings). None jen pro 'podle chuti' nebo 'na postříkání'.")
    unit_cs: Literal["g", "ml", "ks", "lžička", "lžíce", "stroužek", "špetka", "plátek", "snítka", ""]
    note_cs: str | None = Field(default=None, description="Způsob opracování, např. 'nakrájené na 2cm kostky', 'pokojové teploty'.")
    scalable: bool = Field(description="True pro běžné suroviny; False pro olej v rozprašovači na dno koše nebo vodu do lázně.")

class RecipeCS(BaseModel):
    is_valid_recipe: bool = Field(description="False pro recepty pro zvířata (dog treats) nebo čistě studené recepty bez použití fritézy.")
    rejection_reason: str | None = None
    slug: str
    source_lang: Literal["EN", "DE", "CZ"]
    source_url: str
    title_cs: str
    original_title: str
    category: Literal["hlavni_chod", "priloha", "pecivo_snidane", "dezert", "svacina_predkrm"]
    recommended_mode_2_servings: Literal["spodni_6_5l_dual_blaze", "horni_4_3l", "sync_oba_kose"]
    zone_rationale_cs: str = Field(description="1 věta vysvětlující volbu koše pro 2 porce na Cosori Turbo Tower Pro.")
    base_servings: int = Field(ge=1, le=24, description="Výchozí počet porcí, ke kterému se vztahují hodnoty v ingredients.")
    prep_time_min: int = Field(ge=0)
    cook_time_min: int = Field(ge=1)
    preheat_needed: bool = Field(description="True pouze pro steaky/prudké grilování (3 min), jinak u Turbo Tower Pro False.")
    baskets: list[BasketSetting]
    internal_target_temp_c: int | None = Field(default=None, description="Přesná cílová vnitřní teplota pro vpichový teploměr v °C (nezaokrouhlovat na 5 °C).")
    ingredients: list[Ingredient]
    steps_cs: list[str] = Field(description="Stručné, technicky přesné kroky postupu v češtině upravené pro Cosori Turbo Tower Pro.")
    pro_tip_cs: str | None = Field(default=None, description="Praktický tip pro keramický povrch, rošt nebo funkci SYNC.")
