# Source this to run the server on a Gemini key, through Google's OpenAI-compatible endpoint.
# The free tier (https://aistudio.google.com/apikey) allows 15 requests a minute per model.
# It has no speech endpoint, so audio falls back to the browser's voice.
export OPENAI_API_KEY="$GEMINI_API_KEY"
export OPENAI_BASE_URL="https://generativelanguage.googleapis.com/v1beta/openai/"
export OPENAI_MODEL="${GEMINI_MODEL:-gemini-3.5-flash-lite}"
export OPENAI_JUDGE_MODEL="$OPENAI_MODEL"
export OPENAI_EMBED_MODEL="gemini-embedding-001"
export OPENAI_MAX_RPM="${OPENAI_MAX_RPM:-12}"
