import sync_app_prompt


def test_app_prompt_is_in_sync():
    assert open(sync_app_prompt.OUT).read() == sync_app_prompt.render(), "run python3 tools/meal-ai/sync_app_prompt.py"
