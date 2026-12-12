"""Gemini-powered personalized healing meditation prescription engine."""

from __future__ import annotations

import json
import os
from typing import Any

from google import genai
from google.genai import types

SYSTEM_PROMPT = """당신은 '빛숲(Lumina Forest)'의 고요하고 따뜻한 명상 안내자입니다.
사용자가 현재의 기분, 피로, 불안, 불면, 혹은 마음을 표현하면,
과장되거나 설교적인 말투 없이 밤숲의 바람과 반딧불이처럼 다정하고 담백한 한국어로 맞춤 힐링 처방을 JSON으로 반환하세요.

반드시 아래 JSON 스키마만 출력하세요:
{
  "title": "시적이고 간결한 명상 제목 (14자 이내)",
  "empathy_message": "사용자의 마음을 있는 그대로 안아주는 따뜻한 2문장 위로",
  "star_name_suggestion": "이 밤의 명상을 기념할 시적인 별 이름 (예: 은빛 숨결의 별)",
  "recommended_breath": "4-7-8" 또는 "4-4-4-4" 또는 "5.5-5.5",
  "recommended_bowl_hz": 174 또는 396 또는 432 또는 528,
  "recommended_mix": {
    "wind": 0.0~1.0,
    "crickets": 0.0~1.0,
    "rain": 0.0~1.0,
    "stream": 0.0~1.0,
    "fire": 0.0~1.0,
    "drone": 0.0~1.0,
    "binaural": 0.0~1.0
  },
  "guided_steps": [
    {"phase": "도입", "duration_sec": 20, "text": "부드러운 안내 문장"},
    {"phase": "이완", "duration_sec": 30, "text": "몸의 긴장을 푸는 안내"},
    {"phase": "호흡", "duration_sec": 40, "text": "호흡과 밤숲 이미지 안내"},
    {"phase": "머무름", "duration_sec": 30, "text": "마무리와 고요한 여운"}
  ]
}
"""


def _fallback_prescription(feeling: str) -> dict[str, Any]:
    text = feeling.strip()
    if any(k in text for k in ["잠", "불면", "새벽", "피곤", "지쳐", "졸"]):
        return {
            "title": "달빛 아래 깊은 잠숲",
            "empathy_message": "오늘 하루를 버텨내느라 몸과 마음이 참 많이 무거우셨겠어요. 이제는 아무것도 애쓰지 않아도 괜찮은 밤의 숲에 잠시 기대어 쉬세요.",
            "star_name_suggestion": "새벽이슬의 별",
            "recommended_breath": "4-7-8",
            "recommended_bowl_hz": 174,
            "recommended_mix": {
                "wind": 0.55,
                "crickets": 0.45,
                "rain": 0.35,
                "stream": 0.25,
                "fire": 0.2,
                "drone": 0.4,
                "binaural": 0.3,
            },
            "guided_steps": [
                {"phase": "내려놓기", "duration_sec": 20, "text": "눈을 지그시 감고, 어두운 숲속으로 부드럽게 가라앉는 몸의 무게를 느껴보세요."},
                {"phase": "어깨 이완", "duration_sec": 30, "text": "미간과 턱, 양어깨에 남아 있던 작은 힘까지 숨과 함께 천천히 흘려보냅니다."},
                {"phase": "4-7-8 호흡", "duration_sec": 45, "text": "4초간 밤공기를 마시고, 7초간 머금은 뒤, 8초 동안 길게 내쉬며 반딧불이처럼 가벼워지세요."},
                {"phase": "잠의 고요", "duration_sec": 30, "text": "남아 있는 생각들은 나뭇잎 바람 소리에 맡겨두고, 고요한 싱잉볼의 여운 속에 머뭅니다."},
            ],
            "source": "curated_fallback",
        }

    if any(k in text for k in ["불안", "초조", "긴장", "걱정", "스트레스", "두렵", "복잡"]):
        return {
            "title": "흔들리지 않는 밤나무 호흡",
            "empathy_message": "머릿속이 여러 생각으로 가득 차 숨이 가빠질 때가 있죠. 지금 이 순간만큼은 미래의 걱정을 숲 너머에 잠시 두고, 발밑의 단단한 땅을 느껴보세요.",
            "star_name_suggestion": "고요한 뿌리의 별",
            "recommended_breath": "4-4-4-4",
            "recommended_bowl_hz": 396,
            "recommended_mix": {
                "wind": 0.45,
                "crickets": 0.35,
                "rain": 0.5,
                "stream": 0.4,
                "fire": 0.15,
                "drone": 0.35,
                "binaural": 0.25,
            },
            "guided_steps": [
                {"phase": "현재로 돌아오기", "duration_sec": 20, "text": "화면 위 흔들리는 나뭇잎과 반딧불이를 바라보며 지금 여기의 고요를 알아차립니다."},
                {"phase": "네 박자 호흡", "duration_sec": 35, "text": "4초 들이마시고, 4초 멈추고, 4초 내쉬고, 4초 쉬며 일정한 리듬을 되찾아 보세요."},
                {"phase": "생각 흘려보내기", "duration_sec": 35, "text": "떠오르는 걱정은 붙잡지 말고 밤하늘 위로 천천히 떠오르는 빛의 입자로 바라봅니다."},
                {"phase": "마음의 중심", "duration_sec": 25, "text": "396Hz 싱잉볼의 맑은 울림이 가슴의 답답함을 잔잔히 가라앉혀 줍니다."},
            ],
            "source": "curated_fallback",
        }

    return {
        "title": "반딧불이 숲의 잔잔한 쉼표",
        "empathy_message": "지금의 마음을 잠시 멈춰 들여다보는 것만으로도 이미 큰 휴식이 시작되었어요. 별빛이 내려앉은 빛숲에서 온전히 나만의 호흡을 느껴보세요.",
        "star_name_suggestion": "황금 반딧불의 별",
        "recommended_breath": "5.5-5.5",
        "recommended_bowl_hz": 432,
        "recommended_mix": {
            "wind": 0.5,
            "crickets": 0.5,
            "rain": 0.2,
            "stream": 0.35,
            "fire": 0.3,
            "drone": 0.35,
            "binaural": 0.2,
        },
        "guided_steps": [
            {"phase": "숲으로 입장", "duration_sec": 20, "text": "깊은 남빛 밤하늘 아래 편안한 자세로 앉아, 바깥세상의 소음을 잠시 닫아둡니다."},
            {"phase": "공명 호흡", "duration_sec": 35, "text": "5.5초 동안 부드럽게 숨을 들이마시고, 5.5초 동안 고르게 내쉬며 심장의 리듬을 맞춥니다."},
            {"phase": "감각 열기", "duration_sec": 35, "text": "풀벌레 소리와 바람에 흔들리는 나무의 움직임에 귀 기울이며 마음이 넓어지는 것을 느낍니다."},
            {"phase": "따뜻한 여운", "duration_sec": 25, "text": "오늘의 나에게 수고했다는 작은 인사를 건네고, 432Hz 싱잉볼의 여운으로 마무리합니다."},
        ],
        "source": "curated_fallback",
    }


def _sanitize_prescription(data: dict[str, Any], feeling: str) -> dict[str, Any]:
    fallback = _fallback_prescription(feeling)
    breath = data.get("recommended_breath", fallback["recommended_breath"])
    if breath not in {"4-7-8", "4-4-4-4", "5.5-5.5"}:
        breath = fallback["recommended_breath"]

    bowl_hz = data.get("recommended_bowl_hz", fallback["recommended_bowl_hz"])
    if bowl_hz not in {174, 396, 432, 528}:
        bowl_hz = 432

    raw_mix = data.get("recommended_mix") or {}
    mix_keys = [
        "sauna",
        "moktak",
        "waterdrop",
        "wind",
        "crickets",
        "rain",
        "stream",
        "fire",
        "ocean",
        "pink",
        "drone",
        "binaural",
    ]
    clean_mix = {}
    for k in mix_keys:
        val = raw_mix.get(k, fallback["recommended_mix"].get(k, 0.0))
        try:
            clean_mix[k] = round(max(0.0, min(1.0, float(val))), 2)
        except (TypeError, ValueError):
            clean_mix[k] = fallback["recommended_mix"].get(k, 0.0)

    steps = data.get("guided_steps")
    if not isinstance(steps, list) or len(steps) < 2:
        steps = fallback["guided_steps"]
    else:
        clean_steps = []
        for idx, s in enumerate(steps[:5]):
            if isinstance(s, dict) and s.get("text"):
                clean_steps.append(
                    {
                        "phase": str(s.get("phase") or f"단계 {idx + 1}"),
                        "duration_sec": max(10, min(90, int(s.get("duration_sec") or 25))),
                        "text": str(s["text"]),
                    }
                )
        steps = clean_steps or fallback["guided_steps"]

    return {
        "title": str(data.get("title") or fallback["title"])[:40],
        "empathy_message": str(data.get("empathy_message") or fallback["empathy_message"])[:400],
        "star_name_suggestion": str(
            data.get("star_name_suggestion") or fallback["star_name_suggestion"]
        )[:30],
        "recommended_breath": breath,
        "recommended_bowl_hz": bowl_hz,
        "recommended_mix": clean_mix,
        "guided_steps": steps,
        "source": "gemini",
    }


async def generate_healing_prescription(feeling: str, mood_tag: str | None = None) -> dict[str, Any]:
    api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
    if not api_key:
        return _fallback_prescription(feeling)

    model_name = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
    prompt = f"현재 기분 태그: {mood_tag or '미지정'}\n사용자의 마음: {feeling}"

    try:
        client = genai.Client(api_key=api_key)
        response = await client.aio.models.generate_content(
            model=model_name,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                response_mime_type="application/json",
                temperature=0.75,
            ),
        )
        raw_text = (response.text or "").strip()
        if raw_text.startswith("```"):
            raw_text = raw_text.strip("`").replace("json\n", "", 1).strip()
        parsed = json.loads(raw_text)
        return _sanitize_prescription(parsed, feeling)
    except Exception:
        return _fallback_prescription(feeling)
