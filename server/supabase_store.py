"""Supabase PostgREST async storage layer for Lumina Forest (빛숲)."""

from __future__ import annotations

import os
from typing import Any

import httpx


class SupabaseStore:
    def __init__(self) -> None:
        self.url = os.getenv("SUPABASE_URL", "").rstrip("/")
        self.key = (
            os.getenv("SUPABASE_PUBLISHABLE_KEY")
            or os.getenv("SUPABASE_ANON_KEY")
            or os.getenv("SUPABASE_KEY")
            or ""
        )

    @property
    def configured(self) -> bool:
        return bool(self.url and self.key)

    def _headers(self, prefer: str | None = None) -> dict[str, str]:
        headers = {
            "apikey": self.key,
            "Authorization": f"Bearer {self.key}",
            "Content-Type": "application/json",
        }
        if prefer:
            headers["Prefer"] = prefer
        return headers

    async def list_stars(self, user_key: str, limit: int = 80) -> list[dict[str, Any]]:
        if not self.configured:
            return []
        endpoint = f"{self.url}/rest/v1/lumina_constellation_stars"
        params = {
            "user_key": f"eq.{user_key}",
            "order": "created_at.asc",
            "limit": str(limit),
        }
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(endpoint, headers=self._headers(), params=params)
            resp.raise_for_status()
            return resp.json()

    async def create_star(self, payload: dict[str, Any]) -> dict[str, Any]:
        if not self.configured:
            return payload
        endpoint = f"{self.url}/rest/v1/lumina_constellation_stars"
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                endpoint,
                headers=self._headers("return=representation"),
                json=payload,
            )
            resp.raise_for_status()
            rows = resp.json()
            return rows[0] if rows else payload

    async def delete_star(self, user_key: str, star_id: str) -> bool:
        if not self.configured:
            return True
        endpoint = f"{self.url}/rest/v1/lumina_constellation_stars"
        params = {"id": f"eq.{star_id}", "user_key": f"eq.{user_key}"}
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.delete(endpoint, headers=self._headers(), params=params)
            resp.raise_for_status()
            return True

    async def list_presets(self, user_key: str) -> list[dict[str, Any]]:
        if not self.configured:
            return []
        endpoint = f"{self.url}/rest/v1/lumina_sound_presets"
        params = {"user_key": f"eq.{user_key}", "order": "created_at.desc", "limit": "20"}
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(endpoint, headers=self._headers(), params=params)
            resp.raise_for_status()
            return resp.json()

    async def save_preset(self, payload: dict[str, Any]) -> dict[str, Any]:
        if not self.configured:
            return payload
        endpoint = f"{self.url}/rest/v1/lumina_sound_presets"
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                endpoint,
                headers=self._headers("return=representation"),
                json=payload,
            )
            resp.raise_for_status()
            rows = resp.json()
            return rows[0] if rows else payload

    async def delete_preset(self, user_key: str, preset_id: str) -> bool:
        if not self.configured:
            return True
        endpoint = f"{self.url}/rest/v1/lumina_sound_presets"
        params = {"id": f"eq.{preset_id}", "user_key": f"eq.{user_key}"}
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.delete(endpoint, headers=self._headers(), params=params)
            resp.raise_for_status()
            return True

    async def save_prescription(self, payload: dict[str, Any]) -> dict[str, Any]:
        if not self.configured:
            return payload
        endpoint = f"{self.url}/rest/v1/lumina_ai_prescriptions"
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                endpoint,
                headers=self._headers("return=representation"),
                json=payload,
            )
            resp.raise_for_status()
            rows = resp.json()
            return rows[0] if rows else payload

    async def list_prescriptions(self, user_key: str, limit: int = 10) -> list[dict[str, Any]]:
        if not self.configured:
            return []
        endpoint = f"{self.url}/rest/v1/lumina_ai_prescriptions"
        params = {
            "user_key": f"eq.{user_key}",
            "order": "created_at.desc",
            "limit": str(limit),
        }
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(endpoint, headers=self._headers(), params=params)
            resp.raise_for_status()
            return resp.json()
