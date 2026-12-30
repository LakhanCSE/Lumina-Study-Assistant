from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.models import Deck, Flashcard, ReviewLog, SourceDocument, Summary


def seed_sample_deck(db: Session) -> Deck:
    """Create a rich, realistic demo deck so users can explore the app immediately."""
    now = datetime.now(timezone.utc)

    deck = Deck(
        title="Neuroscience of Memory",
        description="Core mechanisms of encoding, consolidation, synaptic plasticity, and spaced repetition.",
        subject="Biology & Learning",
        color="#15803D",
    )
    db.add(deck)
    db.flush()

    sample_text = (
        "Human memory operates across three primary stages: encoding, storage, and retrieval. "
        "Working memory temporarily holds roughly 4±1 chunks of information in the prefrontal cortex "
        "before relevant details are transferred to long-term storage via consolidation.\n\n"
        "The hippocampus plays a crucial role in consolidating declarative (explicit) memories—such as "
        "facts (semantic memory) and personal events (episodic memory). Over time, through systems "
        "consolidation occurring heavily during slow-wave sleep, memories become stabilized across the "
        "neocortex and rely less on the hippocampus.\n\n"
        "At the cellular level, Long-Term Potentiation (LTP) strengthens synaptic connections through "
        "repeated, high-frequency activation—popularly summarized as 'neurons that fire together, wire "
        "together' (Hebb's Law). Active recall and spaced repetition take advantage of the spacing effect "
        "to counteract the Ebbinghaus forgetting curve, pushing memories into durable long-term storage "
        "while minimizing total study time."
    )

    doc = SourceDocument(
        deck_id=deck.id,
        title="Chapter 4 — How Memory & Consolidation Work",
        source_type="paste",
        original_filename=None,
        stored_filename=None,
        file_size_bytes=len(sample_text.encode("utf-8")),
        extracted_text=sample_text,
        word_count=len(sample_text.split()),
        page_count=None,
    )
    db.add(doc)
    db.flush()

    summary = Summary(
        deck_id=deck.id,
        document_id=doc.id,
        title="Memory Systems, LTP & Spaced Repetition",
        tldr=(
            "Long-term memories are formed in three stages—encoding, storage, and retrieval—with the "
            "hippocampus acting as a temporary hub that consolidates explicit facts and events into the "
            "neocortex, especially during sleep. At the synaptic level, Long-Term Potentiation (LTP) "
            "strengthens active pathways, explaining why active recall and spaced repetition outperform "
            "passive cramming."
        ),
        key_concepts=[
            {
                "term": "Working Memory",
                "explanation": (
                    "A short-term mental workspace centered in the prefrontal cortex that holds roughly "
                    "4±1 chunks of information at once while actively processing a task."
                ),
                "importance": "high",
            },
            {
                "term": "Systems Consolidation",
                "explanation": (
                    "The gradual transfer of explicit memories from hippocampal dependency to stable "
                    "storage across the neocortex, heavily facilitated during slow-wave sleep."
                ),
                "importance": "high",
            },
            {
                "term": "Long-Term Potentiation (LTP)",
                "explanation": (
                    "Persistent strengthening of synapses following high-frequency stimulation, serving "
                    "as the primary cellular mechanism underlying learning and memory."
                ),
                "importance": "high",
            },
            {
                "term": "Spacing Effect",
                "explanation": (
                    "Reviewing material at expanding intervals interrupts the Ebbinghaus forgetting curve "
                    "and dramatically increases long-term retention compared to massed practice."
                ),
                "importance": "medium",
            },
        ],
        bullet_points=[
            "Memory progresses through three sequential stages: encoding, storage, and retrieval.",
            "Working memory capacity is tightly limited (~4±1 meaningful chunks), so chunking aids learning.",
            "Declarative (explicit) memory splits into semantic (facts/concepts) and episodic (personal events).",
            "The hippocampus is essential for forming new explicit memories, not for storing old ones permanently.",
            "Slow-wave sleep replays neural patterns to drive hippocampus-to-neocortex systems consolidation.",
            "Hebb's Law summarizes associative plasticity: neurons that fire together wire together.",
            "Active recall strengthens retrieval pathways more effectively than passive rereading.",
        ],
        glossary=[
            {"term": "Encoding", "definition": "Converting sensory input into a neural representation suitable for storage."},
            {"term": "Semantic Memory", "definition": "Explicit memory of general facts, concepts, and vocabulary."},
            {"term": "Episodic Memory", "definition": "Explicit memory of personal experiences tied to time and place."},
            {"term": "Hippocampus", "definition": "Medial temporal lobe structure critical for consolidating new declarative memories."},
            {"term": "LTP", "definition": "Long-Term Potentiation — lasting enhancement in signal transmission between neurons."},
        ],
        exam_tips=[
            "Distinguish semantic vs. episodic memory cleanly—both are subtypes of declarative (explicit) memory.",
            "Remember the hippocampus does NOT permanently store all memories; it orchestrates consolidation.",
            "Connect the spacing effect directly to countering the Ebbinghaus forgetting curve.",
            "Link Hebb's Law ('fire together, wire together') to its cellular mechanism, LTP.",
        ],
        model_name="sample-seed",
    )
    db.add(summary)

    cards_spec = [
        (
            "What are the three sequential stages of human memory?",
            "Encoding, storage, and retrieval.",
            "Think: input → save → load.",
            "easy",
            ["basics", "memory"],
            0, 0, 2.5, now - timedelta(minutes=5),
        ),
        (
            "Roughly how many chunks of information can working memory hold at once?",
            "About 4 ± 1 chunks, temporarily maintained in the prefrontal cortex.",
            "Smaller than the classic 7±2 estimate.",
            "easy",
            ["working-memory"],
            0, 0, 2.5, now - timedelta(minutes=4),
        ),
        (
            "What is the difference between semantic and episodic memory?",
            "Semantic memory stores general facts and concepts, while episodic memory stores personal events anchored in time and place. Both are declarative (explicit) memory.",
            "S = facts/symbols, E = events.",
            "medium",
            ["declarative", "concepts"],
            0, 0, 2.5, now - timedelta(minutes=3),
        ),
        (
            "What role does the hippocampus play in long-term memory?",
            "It consolidates new declarative (explicit) memories and gradually transfers them to the neocortex rather than storing them permanently itself.",
            "Think of it as a temporary staging server.",
            "medium",
            ["hippocampus", "consolidation"],
            0, 0, 2.5, now - timedelta(minutes=2),
        ),
        (
            "Which sleep stage strongly supports systems consolidation?",
            "Slow-wave sleep (deep non-REM sleep), during which hippocampal patterns are replayed to stabilize neocortical networks.",
            "Deep, slow brainwaves.",
            "medium",
            ["sleep", "consolidation"],
            0, 0, 2.5, now - timedelta(minutes=1),
        ),
        (
            "What is Long-Term Potentiation (LTP)?",
            "A persistent strengthening of synaptic connections produced by repeated, high-frequency neural activation — the cellular basis of Hebb's Law.",
            "Neurons that fire together, wire together.",
            "hard",
            ["ltp", "plasticity"],
            3, 18, 2.6, now + timedelta(days=14),
        ),
        (
            "Why does spaced repetition beat cramming (massed practice)?",
            "Spaced reviews leverage the spacing effect to interrupt the Ebbinghaus forgetting curve just before forgetting occurs, reinforcing retrieval pathways with less total study time.",
            "Timing beats total hours.",
            "medium",
            ["spaced-repetition"],
            3, 21, 2.65, now + timedelta(days=18),
        ),
    ]

    for front, back, hint, diff, tags, reps, interval, ef, due in cards_spec:
        card = Flashcard(
            deck_id=deck.id,
            document_id=doc.id,
            front=front,
            back=back,
            hint=hint,
            difficulty=diff,
            tags=tags,
            repetitions=reps,
            interval_days=interval,
            ease_factor=ef,
            due_at=due,
            last_reviewed_at=(now - timedelta(days=1)) if reps > 0 else None,
        )
        db.add(card)
        db.flush()
        if reps > 0:
            db.add(
                ReviewLog(
                    flashcard_id=card.id,
                    deck_id=deck.id,
                    rating=4,
                    interval_before=6,
                    interval_after=interval,
                    ease_before=2.5,
                    ease_after=ef,
                    reviewed_at=now - timedelta(days=1),
                )
            )

    db.commit()
    db.refresh(deck)
    return deck
