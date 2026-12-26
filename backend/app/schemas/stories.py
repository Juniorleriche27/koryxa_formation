from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field, field_validator, model_validator

SUPPORTED_SCHEMA_VERSIONS = {"1.0", "1.0.0"}

StoryType = Literal["standalone", "series_episode"]
NarrativeFormat = Literal["narrative_dialogue", "dialogue", "chat"]
BlockType = Literal["narration", "dialogue", "message"]
EditorialStatus = Literal["draft", "published", "archived"]

PrimaryTheme = Literal[
    "couple",
    "family",
    "friendship",
    "neighborhood",
    "work",
    "commerce",
    "studies",
    "money",
    "social_appearances",
    "digital_life",
    "transport",
    "collective_life",
]

PrimaryTone = Literal["humor", "tenderness", "light_suspense", "social_irony"]

EndingType = Literal[
    "comic_reversal",
    "misunderstanding_resolved",
    "emotional_resolution",
    "ironic_observation",
    "open_resolution",
    "cliffhanger",
]

StoryEventName = Literal[
    "selection_displayed",
    "card_impression",
    "story_clicked",
    "reading_started",
    "reading_progress",
    "reading_completed",
    "active_reading_heartbeat",
    "share_initiated",
    "link_copied",
    "suggestion_opened",
    "next_episode_clicked",
    "free_course_clicked",
    "free_course_started",
    "story_liked",
    "story_disliked",
    "next_episode_requested",
    "app_installed",
]

MAX_IMPORT_PAYLOAD_BYTES = 10_000_000  # 10 Mo
MAX_STORIES_PER_BATCH = 500
MAX_BLOCKS_PER_STORY = 300
MAX_BLOCK_TEXT_LENGTH = 2_500
MAX_TITLE_LENGTH = 180
MAX_HOOK_LENGTH = 400


class CharacterInput(BaseModel):
    id: str = Field(min_length=2, max_length=80)
    name: str = Field(min_length=1, max_length=80)
    role: str = Field(default="", max_length=120)
    traits: list[str] = Field(default_factory=list, max_length=12)


class ContentBlockInput(BaseModel):
    type: BlockType
    speaker_id: str | None = Field(default=None, max_length=80)
    text: str = Field(min_length=1, max_length=MAX_BLOCK_TEXT_LENGTH)

    @field_validator("text")
    @classmethod
    def clean_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Le texte d'un bloc ne peut pas être vide")
        return cleaned


class EpisodeOutlineInput(BaseModel):
    episode_number: int = Field(ge=1, le=500)
    story_id: str = Field(min_length=2, max_length=80)
    premise: str = Field(default="", max_length=600)
    continuity_changes: list[str] = Field(default_factory=list, max_length=20)


class SeriesImportInput(BaseModel):
    id: str = Field(min_length=2, max_length=80)
    title: str = Field(min_length=2, max_length=MAX_TITLE_LENGTH)
    premise: str = Field(default="", max_length=1000)
    setting: str = Field(default="", max_length=300)
    characters: list[CharacterInput] = Field(default_factory=list, max_length=40)
    relationship_notes: list[str] = Field(default_factory=list, max_length=40)
    continuity_facts: list[str] = Field(default_factory=list, max_length=60)
    episode_outline: list[EpisodeOutlineInput] = Field(default_factory=list, max_length=100)


class StoryImportInput(BaseModel):
    id: str = Field(min_length=2, max_length=80)
    version: int = Field(default=1, ge=1, le=1000)
    language: str = Field(default="fr", min_length=2, max_length=16)
    title: str = Field(min_length=2, max_length=MAX_TITLE_LENGTH)
    hook: str = Field(min_length=4, max_length=MAX_HOOK_LENGTH)
    summary: str = Field(default="", max_length=1500)
    story_type: StoryType
    narrative_format: NarrativeFormat
    primary_theme: PrimaryTheme
    secondary_themes: list[PrimaryTheme] = Field(default_factory=list, max_length=5)
    primary_tone: PrimaryTone
    humor_devices: list[str] = Field(default_factory=list, max_length=12)
    setting: str = Field(default="", max_length=300)
    characters: list[CharacterInput] = Field(default_factory=list, max_length=30)
    content_blocks: list[ContentBlockInput] = Field(min_length=1, max_length=MAX_BLOCKS_PER_STORY)
    series_id: str | None = Field(default=None, max_length=80)
    episode_number: int | None = Field(default=None, ge=1, le=500)
    previous_episode_id: str | None = Field(default=None, max_length=80)
    next_episode_id: str | None = Field(default=None, max_length=80)
    ending_type: EndingType
    plot_signature: str | dict[str, Any] = ""
    keywords: list[str] = Field(default_factory=list, max_length=20)
    content_warnings: list[str] = Field(default_factory=list, max_length=10)
    editorial_status: EditorialStatus = "draft"
    provenance: dict[str, Any] = Field(default_factory=dict)

    @model_validator(mode="after")
    def validate_series_and_speakers(self) -> "StoryImportInput":
        if self.story_type == "standalone":
            if any(
                v is not None
                for v in (self.series_id, self.episode_number, self.previous_episode_id, self.next_episode_id)
            ):
                raise ValueError(
                    "Pour une histoire standalone, series_id, episode_number, previous_episode_id et next_episode_id doivent être null"
                )
        else:
            if not self.series_id or self.episode_number is None:
                raise ValueError("Pour un series_episode, series_id et episode_number sont requis")

        char_ids = {c.id for c in self.characters}
        for idx, block in enumerate(self.content_blocks):
            if block.type in {"dialogue", "message"} and block.speaker_id and char_ids and block.speaker_id not in char_ids:
                raise ValueError(
                    f"Bloc #{idx} : speaker_id '{block.speaker_id}' absent de la liste characters"
                )
        return self


class GeminiBatchImportEnvelope(BaseModel):
    schema_version: str = Field(min_length=1, max_length=16)
    batch_id: str = Field(min_length=2, max_length=80)
    stories: list[StoryImportInput] = Field(default_factory=list, max_length=MAX_STORIES_PER_BATCH)
    series: list[SeriesImportInput] = Field(default_factory=list, max_length=50)
    batch_manifest: dict[str, Any] = Field(default_factory=dict)

    @field_validator("schema_version")
    @classmethod
    def check_schema_version(cls, value: str) -> str:
        if value.strip() not in SUPPORTED_SCHEMA_VERSIONS:
            raise ValueError(f"schema_version '{value}' non supportée (attendu: {', '.join(sorted(SUPPORTED_SCHEMA_VERSIONS))})")
        return value.strip()


class ImportBatchRequest(BaseModel):
    envelope: GeminiBatchImportEnvelope
    dry_run: bool = False
    allow_version_upgrade: bool = False
    is_demo: bool = False


class StoryUpdateAdminSchema(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=MAX_TITLE_LENGTH)
    hook: str | None = Field(default=None, min_length=4, max_length=MAX_HOOK_LENGTH)
    primary_theme: PrimaryTheme | None = None
    secondary_themes: list[PrimaryTheme] | None = None
    primary_tone: PrimaryTone | None = None
    setting: str | None = Field(default=None, max_length=300)
    keywords: list[str] | None = None
    content_warnings: list[str] | None = None
    characters: list[CharacterInput] | None = None
    content_blocks: list[ContentBlockInput] | None = None
    is_featured: bool | None = None
    featured_rank: int | None = None


class StoryStatusUpdateSchema(BaseModel):
    editorial_status: EditorialStatus


class StoryEventInput(BaseModel):
    event_id: str = Field(min_length=4, max_length=120)
    event_name: StoryEventName
    timestamp: str = Field(min_length=10, max_length=64)
    session_id: str = Field(min_length=4, max_length=120)
    story_id: str | None = Field(default=None, max_length=80)
    series_id: str | None = Field(default=None, max_length=80)
    navigation_source: str = Field(default="direct", max_length=80)
    suggestion_slot: str | None = Field(default=None, max_length=80)
    recommendation_version: str | None = Field(default=None, max_length=40)
    progress_milestone: int | None = Field(default=None, ge=0, le=100)
    active_reading_seconds: int | None = Field(default=None, ge=0, le=7200)
    last_block_index: int | None = Field(default=None, ge=0, le=500)
    is_admin_traffic: bool = False
    metadata: dict[str, Any] = Field(default_factory=dict)


class GenerationJobRequest(BaseModel):
    theme: PrimaryTheme
    tone: PrimaryTone
    narrative_format: NarrativeFormat = "narrative_dialogue"
    writing_style: Literal["linear", "standard"] = "standard"
    idempotency_key: str = Field(min_length=4, max_length=120)
    custom_instruction: str | None = Field(default=None, max_length=400)
    preferred_provider: str | None = Field(default=None, max_length=40)
    use_simulated_provider: bool = False


class ManualStoryCreateSchema(BaseModel):
    title: str = Field(min_length=2, max_length=MAX_TITLE_LENGTH)
    hook: str | None = Field(default=None, max_length=MAX_HOOK_LENGTH)
    body_text: str = Field(min_length=20, max_length=40000)
    primary_theme: PrimaryTheme = "couple"
    primary_tone: PrimaryTone = "humor"
    writing_style: Literal["linear", "narrative_dialogue", "chat"] = "linear"
    setting: str = Field(default="", max_length=300)
    publish_now: bool = False
    is_series_episode: bool = False
    series_id: str | None = Field(default=None, max_length=80)
    new_series_title: str | None = Field(default=None, max_length=180)
    new_series_premise: str = Field(default="", max_length=500)
    episode_number: int | None = Field(default=None, ge=1, le=500)


class SpiceUpStoryRequest(BaseModel):
    humor_style: Literal["punchy", "absurd", "sarcastic", "everyday_african"] = "punchy"
    custom_instruction: str | None = Field(default=None, max_length=400)
    preferred_provider: str | None = Field(default=None, max_length=40)
    use_simulated_provider: bool = False
