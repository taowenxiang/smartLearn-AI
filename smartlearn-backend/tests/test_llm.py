from services.llm import evidence_page_numbers, select_relevant_pages


PAGES = [
    {"page": 5, "text": "Each attention head has dimension 64."},
    {
        "page": 7,
        "text": "We used the Adam optimizer and a warmup learning rate schedule.",
    },
    {"page": 8, "text": "Translation accuracy results are reported here."},
]


def test_retrieval_selects_exact_optimizer_evidence_page_first():
    selected = select_relevant_pages(
        PAGES,
        "What optimizer and learning-rate schedule are used to train the Transformer?",
    )

    assert selected[0]["page"] == 7


def test_retrieval_selects_attention_dimension_page():
    selected = select_relevant_pages(
        PAGES,
        "What is the dimension of each attention head used in the Transformer?",
    )

    assert selected[0]["page"] == 5


def test_evidence_page_uses_specific_query_matches():
    assert evidence_page_numbers(
        PAGES,
        "What optimizer and learning-rate schedule are used to train the Transformer?",
    ) == [7]


def test_evidence_page_rejects_weak_unknown_match():
    assert evidence_page_numbers(
        PAGES,
        "What accuracy does it achieve on ImageNet image classification?",
    ) == []
