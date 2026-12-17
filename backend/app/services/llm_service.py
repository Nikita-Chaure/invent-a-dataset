import json
import re
from typing import Any, Dict, List, Optional, Tuple
from langchain_openai import ChatOpenAI

from ..config import settings
from .prompt_service import build_langchain_prompt


# Domain knowledge bank for rich Operating Systems demo samples when requested
OS_CONCEPTS = [
    ("Process vs Thread", "Explain the structural and scheduling differences between a process and a thread in an operating system.",
     "A process is an independent execution unit with its own virtual address space, file descriptors, and OS resources, whereas a thread is a lightweight execution path within a process that shares the process's code, data, and heap segments while maintaining its own program counter, registers, and stack. Context switching between threads of the same process is faster because it avoids flushing the TLB and switching page tables."),
    ("Deadlock Conditions", "What are the four Coffman conditions required for a deadlock to occur, and how can an OS prevent them?",
     "Deadlock requires four simultaneous conditions: (1) Mutual Exclusion, (2) Hold and Wait, (3) No Preemption, and (4) Circular Wait. An OS can prevent deadlock by breaking any one condition—for example, enforcing a strict global resource ordering breaks Circular Wait, or requiring processes to request all needed resources atomically breaks Hold and Wait."),
    ("Virtual Memory & Paging", "How does paging enable virtual memory, and what role does the Translation Lookaside Buffer (TLB) play?",
     "Paging divides virtual memory into fixed-size pages and physical RAM into matching frames, allowing non-contiguous physical allocation via a per-process page table. Because reading page tables from RAM on every memory access would halve performance, the hardware TLB caches recent virtual-to-physical frame translations for single-cycle lookup."),
    ("CPU Scheduling Algorithms", "Compare Shortest Job First (SJF) and Round Robin (RR) CPU scheduling in terms of turnaround time and starvation.",
     "SJF minimizes average waiting time by running the shortest CPU burst next, but long jobs can suffer starvation if short jobs continually arrive. Round Robin assigns a fixed time quantum to each ready process in a FIFO queue, guaranteeing bounded response time and eliminating starvation at the cost of higher context-switch overhead if the quantum is too small."),
    ("Semaphore vs Mutex", "When should a developer use a binary semaphore versus a mutex for thread synchronization?",
     "A mutex enforces ownership: only the thread that acquires the mutex can release it, enabling priority inheritance to mitigate priority inversion. A semaphore is a signaling mechanism without strict ownership, making it suitable for producer-consumer coordination or counting available resource slots across multiple threads."),
    ("Page Replacement (LRU vs FIFO)", "Why does Belady's Anomaly occur in FIFO page replacement but not in Least Recently Used (LRU)?",
     "Belady's Anomaly occurs when allocating more physical frames increases page faults. FIFO is not a stack algorithm—the set of pages held in k frames is not necessarily a subset of pages held in k+1 frames. LRU satisfies the stack property because the k most recently used pages are always a subset of the k+1 most recently used pages."),
    ("System Calls & Kernel Mode", "How does a user-space application safely invoke privileged OS operations via a system call?",
     "User programs execute in unprivileged user mode and cannot directly access hardware or kernel memory. To request services like file I/O or process creation, the program executes a trap/syscall instruction (via libc wrappers), which switches the CPU to kernel mode, validates arguments in the kernel syscall handler, performs the operation, and returns to user mode."),
    ("Thrashing & Working Set", "What causes thrashing in a virtual memory system, and how does the Working Set model mitigate it?",
     "Thrashing happens when active processes collectively require more frames than available RAM, causing continuous page faults and disk swapping so CPU utilization collapses. Denning's Working Set model tracks the set of pages referenced within a recent time window Δ; if the sum of working sets exceeds physical memory, the OS suspends a process to restore frame headroom."),
    ("Copy-on-Write (fork)", "How does Copy-on-Write (CoW) optimize the fork() system call in Unix-like operating systems?",
     "Instead of eagerly duplicating the parent process's entire address space during fork(), the OS marks shared physical pages as read-only for both parent and child. Only when either process attempts a write does a page-fault handler allocate a private copy of that specific page, drastically reducing memory copies especially when fork() is followed by exec()."),
    ("I/O Scheduling & Disk/NVMe Queues", "How do modern OS I/O schedulers balance throughput and latency for SSDs compared to spinning HDDs?",
     "HDD schedulers like Elevator/SCAN reorder requests by cylinder to minimize mechanical seek latency. Because NVMe SSDs have no moving heads and support deep parallel submission/completion queues, modern Linux blk-mq schedulers (such as mq-deadline or none) focus on multi-core lockless queuing, fairness, and avoiding starvation rather than seek minimization."),
    ("Inter-Process Communication (IPC)", "Compare shared memory and message passing as IPC mechanisms in terms of speed and synchronization complexity.",
     "Shared memory maps a common memory region into multiple processes' address spaces, delivering near-memory-bus speed after setup because the kernel is not involved per transfer, though processes must explicitly synchronize access using semaphores or mutexes. Message passing copies data through kernel buffers, which adds syscall/copy overhead but handles synchronization implicitly."),
    ("File System Inodes", "What metadata is stored inside a Unix inode, and why are file names stored in directory entries instead?",
     "An inode stores file permissions, owner/group IDs, size, timestamps, link count, and pointers to data blocks (direct, indirect, double-indirect), but not the file name. Storing names in directory entries mapping name→inode allows hard links, where multiple directory entries point to the same underlying inode."),
    ("Banker's Algorithm", "How does Dijkstra's Banker's Algorithm determine whether a resource allocation state is safe?",
     "The Banker's Algorithm simulates granting a resource request and checks whether there exists at least one safe sequence of processes such that every process can obtain its remaining maximum declared resources, finish, and release its holdings for subsequent processes. If no safe sequence exists, the request is deferred."),
    ("Interrupts vs Polling", "Under what workload conditions does polling outperform interrupt-driven I/O?",
     "Interrupt-driven I/O excels for sporadic events because the CPU performs useful work instead of busy-waiting. However, under extremely high packet rates (e.g., 100Gbps NICs), per-packet interrupts trigger interrupt storms; hybrid polling (such as Linux NAPI) disables interrupts during bursts and polls batches efficiently."),
    ("Context Switch Mechanics", "What CPU and OS state must be saved and restored during a full process context switch?",
     "During a context switch, the kernel saves the outgoing process's general-purpose registers, stack pointer, program counter, processor status flags, and FPU/SIMD state into its Process Control Block (PCB), updates scheduling/accounting metadata, switches the page directory base register (e.g., CR3 on x86) if changing address spaces, and restores the incoming process's PCB state."),
    ("Priority Inversion", "What is priority inversion, and how did Mars Pathfinder's real-time OS issue demonstrate Priority Inheritance?",
     "Priority inversion occurs when a high-priority task waits on a mutex held by a low-priority task that is continually preempted by medium-priority tasks. Priority Inheritance temporarily elevates the low-priority lock holder to the highest priority of any task waiting on that mutex so it can finish and release the lock promptly."),
    ("Multi-Level Feedback Queue (MLFQ)", "How does a Multi-Level Feedback Queue scheduler infer CPU-bound versus I/O-bound workloads without prior burst knowledge?",
     "MLFQ places new jobs in the highest-priority queue with short time slices. Interactive/I/O-bound tasks yield before exhausting their quantum and remain at high priority, while CPU-bound tasks consume full quanta and are demoted to lower-priority queues with longer slices. Periodic priority boosts prevent starvation."),
    ("Memory Fragmentation", "Distinguish between internal fragmentation and external fragmentation with concrete allocation examples.",
     "Internal fragmentation occurs when allocated fixed-size blocks exceed the requested size—such as allocating a 4KB page for a 100-byte structure, wasting 3996 bytes inside the block. External fragmentation happens when total free memory is sufficient for a request, but exists in non-contiguous small holes between allocations, common in variable-partition heaps without compaction."),
    ("Zombie vs Orphan Processes", "What is the difference between a zombie process and an orphan process, and how does the OS clean up each?",
     "A zombie process has terminated execution, yet its PCB entry remains in the process table so its parent can read its exit status via wait(). An orphan process is still running after its parent exits; the kernel reparents it to init/PID 1, which periodically calls wait() to reap it once it finishes."),
    ("RAID Levels & Fault Tolerance", "Compare RAID 1, RAID 5, and RAID 10 in terms of storage efficiency, write penalty, and fault tolerance.",
     "RAID 1 mirrors data across pairs of disks (50% capacity efficiency, fast reads). RAID 5 stripes data with distributed parity across N disks ((N-1)/N efficiency), tolerating 1 disk failure but incurring a read-modify-write parity penalty on small writes. RAID 10 combines mirroring and striping (50% efficiency), delivering high random-write performance and surviving multiple drive failures across distinct mirrors."),
]

GENERIC_ANGLES = [
    ("Foundational Concepts", "core principles and architectural building blocks"),
    ("Practical Application", "real-world implementation patterns and trade-offs"),
    ("Troubleshooting & Edge Cases", "common failure modes, bottlenecks, and diagnostic strategies"),
    ("Comparative Analysis", "comparing competing approaches, algorithms, or design choices"),
    ("Performance & Optimization", "latency, throughput, scalability, and resource efficiency considerations"),
    ("Security & Reliability", "validation, fault tolerance, access control, and risk mitigation"),
    ("Design Scenario", "architecting an end-to-end solution under constraints"),
    ("Evaluation Metrics", "measuring correctness, quality, and operational effectiveness"),
]


def resolve_llm_config(user_settings: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """Determine active LLM provider, API key, model, and base_url."""
    user_settings = user_settings or {}
    provider = (user_settings.get("llm_provider") or "auto").lower()
    api_key = (user_settings.get("llm_api_key") or "").strip()
    model = (user_settings.get("llm_model") or "").strip()
    base_url = (user_settings.get("llm_base_url") or "").strip()

    if not api_key:
        if provider == "groq" or (provider == "auto" and settings.GROQ_API_KEY and not settings.OPENAI_API_KEY):
            api_key = settings.GROQ_API_KEY
            provider = "groq"
        elif provider == "openai" or (provider == "auto" and settings.OPENAI_API_KEY):
            api_key = settings.OPENAI_API_KEY
            provider = "openai"
        elif settings.LLM_API_KEY:
            api_key = settings.LLM_API_KEY

    if provider == "groq":
        base_url = base_url or "https://api.groq.com/openai/v1"
        model = model or settings.LLM_MODEL or "llama-3.3-70b-versatile"
        if model == "gpt-4o-mini":
            model = "llama-3.3-70b-versatile"
    elif provider == "ollama":
        base_url = base_url or "http://localhost:11434/v1"
        model = model or "llama3.1"
        api_key = api_key or "ollama"
    else:
        base_url = base_url or settings.LLM_BASE_URL or None
        model = model or settings.LLM_MODEL or "gpt-4o-mini"

    has_live_llm = bool(api_key)
    return {
        "has_live_llm": has_live_llm,
        "provider": provider if has_live_llm else "demo",
        "api_key": api_key,
        "model": model if has_live_llm else "demo-synthesizer-v1",
        "base_url": base_url,
    }


def _extract_json_array(raw_text: str) -> List[Dict[str, Any]]:
    cleaned = raw_text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    start = cleaned.find("[")
    end = cleaned.rfind("]")
    if start != -1 and end != -1 and end > start:
        cleaned = cleaned[start : end + 1]
    parsed = json.loads(cleaned)
    if isinstance(parsed, dict) and "samples" in parsed:
        parsed = parsed["samples"]
    if not isinstance(parsed, list):
        raise ValueError("LLM did not return a JSON array of samples.")
    return [item for item in parsed if isinstance(item, dict)]


def _normalize_sample_content(item: Dict[str, Any], output_format: str, idx: int, default_difficulty: str) -> Dict[str, Any]:
    diff = item.get("difficulty") or (default_difficulty if default_difficulty != "Mixed" else ["Easy", "Medium", "Hard"][idx % 3])
    if output_format == "Question and Answer":
        return {
            "question": str(item.get("question") or item.get("prompt") or item.get("prompt_or_input") or "").strip(),
            "answer": str(item.get("answer") or item.get("response") or item.get("expected_output") or "").strip(),
            "subtopic": str(item.get("subtopic") or item.get("category") or "General").strip(),
            "difficulty": diff,
        }
    return {
        "record_id": str(item.get("record_id") or f"REC-{idx + 1:03d}"),
        "category": str(item.get("category") or item.get("subtopic") or "General").strip(),
        "difficulty": diff,
        "prompt_or_input": str(item.get("prompt_or_input") or item.get("input") or item.get("question") or "").strip(),
        "expected_output": str(item.get("expected_output") or item.get("output") or item.get("answer") or "").strip(),
        "metadata": item.get("metadata") if isinstance(item.get("metadata"), dict) else {"key_concepts": []},
    }


def _generate_demo_samples(
    title: str,
    topic: str,
    description: str,
    num_samples: int,
    target_audience: str,
    difficulty: str,
    output_format: str,
    additional_instructions: str,
    feedback_directives: str,
) -> List[Dict[str, Any]]:
    """Deterministic yet diverse topic-aware generator for clearly labelled Demo Mode."""
    topic_lower = topic.lower()
    is_os = any(k in topic_lower for k in ["operating system", "os ", "kernel", "linux", "processes"])
    results: List[Dict[str, Any]] = []
    difficulties = ["Easy", "Medium", "Hard"]

    has_feedback_boost = bool(feedback_directives and feedback_directives.strip())
    audience_note = f"Tailored for {target_audience}"
    instruction_note = f" Incorporating constraint: {additional_instructions.strip()}." if additional_instructions.strip() else ""

    for i in range(num_samples):
        diff = difficulties[i % 3] if difficulty == "Mixed" else difficulty

        if is_os:
            concept_name, base_q, base_a = OS_CONCEPTS[i % len(OS_CONCEPTS)]
            cycle = i // len(OS_CONCEPTS)
            if cycle == 0:
                q_text = base_q
                a_text = base_a
            else:
                focus_label, focus_desc = GENERIC_ANGLES[(i + cycle) % len(GENERIC_ANGLES)]
                q_text = f"[{focus_label}] In {topic}, how does {concept_name} impact {focus_desc} for a {diff.lower()}-level system?"
                a_text = (
                    f"{base_a} From a {focus_label.lower()} perspective ({audience_note.lower()}), "
                    f"engineers evaluate {concept_name.lower()} under {focus_desc} to balance latency, predictability, and throughput."
                )
            subtopic = concept_name
        else:
            angle_name, angle_desc = GENERIC_ANGLES[i % len(GENERIC_ANGLES)]
            variant_num = (i // len(GENERIC_ANGLES)) + 1
            subtopic = f"{topic} — {angle_name}"
            if diff == "Easy":
                q_text = f"What are the primary goals and components of {angle_name.lower()} in {topic} (Case {variant_num})?"
                a_text = (
                    f"In {topic}, {angle_name.lower()} focuses on {angle_desc}. "
                    f"For {target_audience}, understanding how {description.rstrip('.')} connects to {angle_name.lower()} "
                    f"provides a clear foundation for applying core concepts accurately.{instruction_note}"
                )
            elif diff == "Medium":
                q_text = f"How would you apply {angle_name.lower()} principles to solve a practical challenge in {topic} (Scenario {variant_num})?"
                a_text = (
                    f"When addressing {topic} challenges involving {angle_desc}, start by decomposing the requirements outlined in "
                    f"'{title}'. A structured workflow evaluates trade-offs, validates inputs against domain constraints, and verifies "
                    f"consistency for {target_audience}.{instruction_note}"
                )
            else:
                q_text = f"Analyze the architectural trade-offs and failure modes of {angle_name.lower()} within advanced {topic} systems (Study {variant_num})."
                a_text = (
                    f"At an advanced level in {topic}, optimizing {angle_desc} requires balancing competing constraints such as "
                    f"accuracy, scalability, and edge-case resilience. Teams must instrument measurable indicators, isolate bottlenecks, "
                    f"and iterate using empirical validation.{instruction_note}"
                )

        if has_feedback_boost:
            a_text += " [Optimized via reviewer feedback: includes explicit rationale, structured clarity, and zero placeholder terms.]"

        if output_format == "Question and Answer":
            results.append({
                "question": q_text,
                "answer": a_text,
                "subtopic": subtopic,
                "difficulty": diff,
            })
        else:
            results.append({
                "record_id": f"REC-{i + 1:03d}",
                "category": subtopic,
                "difficulty": diff,
                "prompt_or_input": q_text,
                "expected_output": a_text,
                "metadata": {
                    "audience": target_audience,
                    "key_concepts": [topic, subtopic, diff],
                },
            })

    return results


async def generate_synthetic_samples(
    title: str,
    topic: str,
    description: str,
    num_samples: int,
    target_audience: str,
    difficulty: str,
    output_format: str,
    additional_instructions: str = "",
    feedback_directives: str = "",
    user_settings: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Generate synthetic dataset samples via LangChain + configured LLM, or Demo Mode if no key."""
    llm_cfg = resolve_llm_config(user_settings)

    prompt_preview = build_langchain_prompt(
        title=title,
        topic=topic,
        description=description,
        batch_count=num_samples,
        target_audience=target_audience,
        difficulty=difficulty,
        output_format=output_format,
        additional_instructions=additional_instructions,
        feedback_directives=feedback_directives,
    )

    if not llm_cfg["has_live_llm"]:
        samples = _generate_demo_samples(
            title=title,
            topic=topic,
            description=description,
            num_samples=num_samples,
            target_audience=target_audience,
            difficulty=difficulty,
            output_format=output_format,
            additional_instructions=additional_instructions,
            feedback_directives=feedback_directives,
        )
        return {
            "samples": samples,
            "generation_mode": "demo",
            "provider": "demo",
            "model": llm_cfg["model"],
            "rendered_prompt": prompt_preview["rendered_prompt"],
            "demo_notice": (
                "Demo Mode: No LLM API key is configured in Settings or environment variables. "
                "Generated structured demonstration samples tailored to your topic and prompt directives."
            ),
        }

    # Live LLM generation using LangChain ChatOpenAI in batches for reliability
    llm_kwargs: Dict[str, Any] = {
        "model": llm_cfg["model"],
        "api_key": llm_cfg["api_key"],
        "temperature": 0.7,
    }
    if llm_cfg["base_url"]:
        llm_kwargs["base_url"] = llm_cfg["base_url"]

    llm = ChatOpenAI(**llm_kwargs)

    collected: List[Dict[str, Any]] = []
    batch_size = 15
    remaining = num_samples

    while remaining > 0:
        current_batch = min(batch_size, remaining)
        existing_hint = ""
        if collected:
            prior_prompts = [
                (s.get("question") or s.get("prompt_or_input") or "")[:90]
                for s in collected[-10:]
            ]
            existing_hint = "\nAvoid duplicating these already generated items:\n- " + "\n- ".join(prior_prompts)

        batch_prompt = build_langchain_prompt(
            title=title,
            topic=topic,
            description=description,
            batch_count=current_batch,
            target_audience=target_audience,
            difficulty=difficulty,
            output_format=output_format,
            additional_instructions=(additional_instructions or "") + existing_hint,
            feedback_directives=feedback_directives,
        )

        response = await llm.ainvoke(batch_prompt["messages"])
        raw_content = response.content if isinstance(response.content, str) else str(response.content)
        parsed_items = _extract_json_array(raw_content)

        for item in parsed_items:
            if len(collected) >= num_samples:
                break
            collected.append(_normalize_sample_content(item, output_format, len(collected), difficulty))

        if len(parsed_items) == 0:
            break
        remaining = num_samples - len(collected)

    return {
        "samples": collected[:num_samples],
        "generation_mode": "llm",
        "provider": llm_cfg["provider"],
        "model": llm_cfg["model"],
        "rendered_prompt": prompt_preview["rendered_prompt"],
        "demo_notice": None,
    }
