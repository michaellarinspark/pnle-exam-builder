import json
import os
import sys
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


OPENAI_API_URL = "https://api.openai.com/v1/responses"


def generate_exam_via_openai(payload: dict) -> dict:
    api_key = os.environ.get("OPENAI_API_KEY", "").strip()
    if not api_key:
        raise ValueError("OPENAI_API_KEY is not configured on the server.")

    source_text = str(payload.get("sourceText", "")).strip()
    requested_count = int(payload.get("requestedCount", 25))
    difficulty = str(payload.get("difficulty", "board-style")).strip()
    model = str(payload.get("model", "gpt-4.1-mini")).strip()

    prompt = f"""
Create a Philippine Nursing Licensure Examination-style practice exam.

Requirements:
- Produce exactly {requested_count} multiple-choice questions.
- Each item must have 4 options only.
- Focus on board-style nursing questions with prioritization, safety, pharmacology, maternal-child, fundamentals, community health, medical-surgical nursing, infection control, ethics, and delegation when supported by the source.
- Difficulty setting: {difficulty}.
- Use concise, realistic clinical stems.
- Include only one best answer per item.
- Provide a rationale for why the correct answer is best.
- Output valid JSON only, matching the requested schema.

Source material:
{source_text[:32000]}
""".strip()

    request_body = {
        "model": model,
        "input": prompt,
        "text": {
            "format": {
                "type": "json_schema",
                "name": "pnle_exam",
                "schema": {
                    "type": "object",
                    "additionalProperties": False,
                    "properties": {
                        "title": {"type": "string"},
                        "subtitle": {"type": "string"},
                        "questions": {
                            "type": "array",
                            "minItems": 1,
                            "items": {
                                "type": "object",
                                "additionalProperties": False,
                                "properties": {
                                    "stem": {"type": "string"},
                                    "choices": {
                                        "type": "array",
                                        "minItems": 4,
                                        "maxItems": 4,
                                        "items": {"type": "string"},
                                    },
                                    "answerIndex": {"type": "integer", "minimum": 0, "maximum": 3},
                                    "rationale": {"type": "string"},
                                    "category": {"type": "string"},
                                },
                                "required": ["stem", "choices", "answerIndex", "rationale", "category"],
                            },
                        },
                    },
                    "required": ["title", "subtitle", "questions"],
                },
            }
        },
    }

    request = urllib.request.Request(
        OPENAI_API_URL,
        data=json.dumps(request_body).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(request, timeout=90) as response:
            response_payload = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        details = error.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"OpenAI API returned {error.code}: {details}") from error
    except urllib.error.URLError as error:
        raise RuntimeError(f"Could not reach OpenAI API: {error.reason}") from error

    output_text = response_payload.get("output_text")
    if not output_text:
        for entry in response_payload.get("output", []):
            for content in entry.get("content", []):
                if content.get("type") == "output_text":
                    output_text = content.get("text")
                    break
            if output_text:
                break

    if not output_text:
        raise RuntimeError("OpenAI response did not contain exam content.")

    try:
        exam = json.loads(output_text)
    except json.JSONDecodeError as error:
        raise RuntimeError("OpenAI returned invalid JSON for the exam.") from error

    questions = exam.get("questions")
    if not isinstance(questions, list) or not questions:
        raise RuntimeError("Generated exam is missing questions.")

    for question in questions:
        choices = question.get("choices")
        if not isinstance(choices, list) or len(choices) != 4:
            raise RuntimeError("Each generated question must include exactly four choices.")

    return exam


class AppHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        super().end_headers()

    def do_POST(self):
        if self.path != "/api/generate":
            self.send_error(404, "Not found")
            return

        content_length = int(self.headers.get("Content-Length", "0"))
        raw_body = self.rfile.read(content_length)

        try:
            payload = json.loads(raw_body.decode("utf-8"))
        except json.JSONDecodeError:
            self.respond_json({"error": "Invalid JSON body."}, status=400)
            return

        try:
            exam = generate_exam_via_openai(payload)
        except ValueError as error:
            self.respond_json({"error": str(error)}, status=400)
            return
        except RuntimeError as error:
            self.respond_json({"error": str(error)}, status=502)
            return
        except Exception as error:
            self.respond_json({"error": f"Unexpected server error: {error}"}, status=500)
            return

        self.respond_json(exam, status=200)

    def respond_json(self, payload: dict, status: int = 200) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def run() -> None:
    host = "0.0.0.0"
    port = int(os.environ.get("PORT", "8000"))
    server = ThreadingHTTPServer((host, port), AppHandler)
    print(f"Serving PNLE Exam Builder at http://127.0.0.1:{port}")
    server.serve_forever()


if __name__ == "__main__":
    try:
        run()
    except KeyboardInterrupt:
        print("\nServer stopped.", file=sys.stderr)
