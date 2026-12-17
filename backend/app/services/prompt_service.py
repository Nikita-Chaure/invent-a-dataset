from typing import Any, Dict, List, Optional
from langchain_core.prompts import ChatPromptTemplate
import re


DEFAULT_SYSTEM_TEMPLATE = (
    "You are an expert synthetic dataset engineer. Generate high-precision, non-repetitive, "
    "pedagogically sound and structurally valid synthetic dataset samples strictly adhering to the requested schema."
)

DEFAULT_GENERATION_TEMPLATE = """Generate {batch_count} unique synthetic dataset samples for the following specification:

Dataset Title: {title}
Topic / Domain: {topic}
Description: {description}
Target Audience: {target_audience}
Difficulty Level: {difficulty}
Output Format: {output_format}
Additional Instructions: {additional_instructions}

{format_instructions}

{feedback_directives}

Return ONLY a valid JSON array of {batch_count} objects with no markdown fencing or commentary."""


def get_format_instructions(output_format: str) -> str:
    if output_format == "Question and Answer":
        return (
            "Each JSON object MUST contain:\n"
            '- "question": A clear, specific question tailored to the target audience and difficulty.\n'
            '- "answer": A comprehensive, accurate, self-contained answer.\n'
            '- "subtopic": Specific subtopic within the domain.\n'
            '- "difficulty": One of "Easy", "Medium", or "Hard".'
        )
    return (
        "Each JSON object MUST be a structured JSON record containing:\n"
        '- "record_id": Short unique identifier string (e.g., "REC-001").\n'
        '- "category": Specific sub-domain or concept category.\n'
        '- "difficulty": One of "Easy", "Medium", or "Hard".\n'
        '- "prompt_or_input": Realistic scenario, query, or input case.\n'
        '- "expected_output": Detailed structured answer, resolution, or target output.\n'
        '- "metadata": Object with "audience" and "key_concepts" (list of strings).'
    )


def build_langchain_prompt(
    title: str,
    topic: str,
    description: str,
    batch_count: int,
    target_audience: str,
    difficulty: str,
    output_format: str,
    additional_instructions: str = "",
    feedback_directives: str = "",
    custom_system_template: Optional[str] = None,
) -> Dict[str, Any]:
    """Construct a structured LangChain ChatPromptTemplate and render prompt messages."""
    system_text = custom_system_template or DEFAULT_SYSTEM_TEMPLATE
    prompt = ChatPromptTemplate.from_messages([
        ("system", system_text),
        ("human", DEFAULT_GENERATION_TEMPLATE),
    ])

    format_instructions = get_format_instructions(output_format)
    directives_block = (
        f"Feedback-Guided Optimization Directives (MUST FOLLOW):\n{feedback_directives.strip()}"
        if feedback_directives and feedback_directives.strip()
        else "Quality Directives: Ensure high diversity across subtopics, zero duplicate questions, and complete explanations."
    )

    variables = {
        "batch_count": batch_count,
        "title": title,
        "topic": topic,
        "description": description,
        "target_audience": target_audience,
        "difficulty": difficulty,
        "output_format": output_format,
        "additional_instructions": additional_instructions or "None",
        "format_instructions": format_instructions,
        "feedback_directives": directives_block,
    }

    formatted_messages = prompt.format_messages(**variables)
    rendered_text = "\n\n".join(f"[{m.type.upper()}]\n{m.content}" for m in formatted_messages)
    return {
        "messages": formatted_messages,
        "rendered_prompt": rendered_text,
        "system_prompt": system_text,
    }


def analyze_feedback_for_optimization(
    samples: List[Dict[str, Any]],
    base_prompt: Optional[str] = None,
    topic: Optional[str] = None,
) -> Dict[str, Any]:
    """Analyze reviewer decisions, edits, and comments to derive prompt optimization directives."""
    approved = [s for s in samples if s.get("review_status") == "approved"]
    rejected = [s for s in samples if s.get("review_status") == "rejected"]
    edited = [s for s in samples if s.get("was_edited")]
    comments = [
        (s.get("reviewer_comment") or "").strip()
        for s in samples
        if (s.get("reviewer_comment") or "").strip()
    ]

    issues_detected: List[str] = []
    directives: List[str] = []

    comment_blob = " ".join(comments).lower()

    if any(k in comment_blob for k in ["short", "brief", "detail", "incomplete", "shallow", "more depth", "explain"]):
        issues_detected.append("Reviewer feedback indicates answers/outputs lacked sufficient depth or completeness.")
        directives.append("Provide multi-step, thorough explanations with concrete examples and edge-case reasoning.")

    if any(k in comment_blob for k in ["duplicate", "repeat", "similar", "repetitive", "redundant"]):
        issues_detected.append("Reviewers flagged repetitive phrasing or overlapping concepts across samples.")
        directives.append("Cover distinct subtopics per sample and vary sentence structure and scenario framing.")

    if any(k in comment_blob for k in ["format", "json", "schema", "structure", "field"]):
        issues_detected.append("Reviewers noted schema or formatting inconsistencies.")
        directives.append("Strictly enforce every required field name, data type, and output schema constraint.")

    if any(k in comment_blob for k in ["off-topic", "off topic", "relevant", "relevance", "audience", "difficulty", "too easy", "too hard"]):
        issues_detected.append("Reviewers reported alignment drift in topic relevance, difficulty, or target audience.")
        directives.append("Align vocabulary, conceptual rigor, and examples strictly with the specified audience and difficulty level.")

    if any(k in comment_blob for k in ["unclear", "ambiguous", "vague", "factual", "wrong", "accurate"]):
        issues_detected.append("Reviewers identified ambiguity or precision concerns in generated samples.")
        directives.append("Use unambiguous technical terminology and verify internal consistency between question/input and answer/output.")

    # Inspect automated validation issues on rejected/warning samples
    low_quality_count = sum(
        1 for s in samples if s.get("validation", {}).get("status") in ("Warning", "Invalid")
    )
    duplicate_count = sum(1 for s in samples if s.get("is_duplicate"))

    if duplicate_count > 0 and "repetitive" not in " ".join(issues_detected).lower():
        issues_detected.append(f"{duplicate_count} semantic duplicate(s) detected in previous batch.")
        directives.append("Avoid paraphrasing earlier samples; enforce distinct conceptual angles for every record.")

    if low_quality_count > 0 and len(issues_detected) < 3:
        issues_detected.append(f"{low_quality_count} sample(s) triggered automated quality warnings or validation failures.")
        directives.append("Eliminate placeholder values, ensure non-empty fields, and maintain balanced answer length.")

    if len(edited) > 0:
        issues_detected.append(f"{len(edited)} sample(s) required manual reviewer edits for clarity or structure.")
        directives.append("Match the refined tone and explicit structure demonstrated in reviewer-edited samples.")

    if not directives:
        issues_detected.append("Baseline prompt analysis completed; adding precision and diversity guardrails.")
        directives = [
            "Maximize conceptual diversity across subtopics and avoid repetitive introductory phrasing.",
            "Include clear technical rationale and practical context calibrated to the target audience.",
            "Verify every required JSON field is populated with complete, well-formatted content.",
        ]

    base = (base_prompt or DEFAULT_GENERATION_TEMPLATE).strip()
    directives_formatted = "\n".join(f"- {d}" for d in directives)
    topic_label = topic or "the target domain"

    optimized_prompt = (
        f"{base}\n\n"
        f"### Feedback-Guided Optimization Rules (Topic: {topic_label})\n"
        f"{directives_formatted}"
    )

    return {
        "stats": {
            "total_analyzed": len(samples),
            "approved_count": len(approved),
            "rejected_count": len(rejected),
            "edited_count": len(edited),
            "comment_count": len(comments),
        },
        "issues_detected": issues_detected,
        "directives": directives,
        "directives_text": directives_formatted,
        "original_prompt": base,
        "optimized_prompt": optimized_prompt,
        "sample_comments": comments[:8],
    }
