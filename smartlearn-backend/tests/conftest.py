import pytest

import main


@pytest.fixture(autouse=True)
def clear_document_store():
    main.documents.clear()
    yield
    main.documents.clear()
