# 구독형 계정에서 API처럼 사용하는 방법

### 1. claude -p 란?

`claude -p`는 Claude Code를 대화 화면 없이 실행해, 질문 하나를 처리하고 결과를 출력한 뒤 바로 끝나는 명령입니다.

![claude -p 요청과 응답](figure-example.svg)

앱이나 스크립트가 이 명령을 실행하면 Claude에게 질문을 보내고 답을 받을 수 있습니다. 구독 계정으로 로그인해 쓰므로 API 키 없이 구독 사용 한도 안에서 동작합니다.

주소로 요청을 보내는 HTTP API가 아니라, 같은 PC나 서버에 설치된 `claude` 명령을 실행해 결과를 받는 방식입니다. 그래서 Claude Code가 설치되어 있고 구독 계정으로 로그인된 곳에서만 쓸 수 있습니다.

`claude -p`는 Claude Agent SDK를 명령줄(CLI)로 쓰는 형태입니다. 같은 기능을 Python(`claude-agent-sdk`)·TypeScript(`@anthropic-ai/claude-agent-sdk`) 패키지로도 쓸 수 있습니다.

### 2. 사용 방법

기본 형태는 아래와 같습니다. 질문은 명령 뒤에 쓰거나 표준 입력으로 넘깁니다.

```bash
claude -p "<질문>" [옵션]
```

자주 쓰는 옵션은 다음과 같습니다.

| 옵션 | 역할 |
|---|---|
| `--output-format <형식>` | 응답 형식 (`text` 기본, `json`, `stream-json`) |
| `--system-prompt "<지시문>"` | Claude Code 기본 지시문 대신 쓸 지시문 |
| `--json-schema '<JSON 스키마>'` | 답을 정해진 JSON 형식으로 받음 |
| `--model <모델>` | 쓸 모델 |
| `--resume <세션 ID>` | 앞의 대화에 이어서 질문 |

질문과 답만 주고받으려면 아래 옵션으로 Claude Code의 부가 기능을 끕니다. 끄지 않으면 도구·설정 정보가 요청에 함께 실려 사용량이 크게 늘어납니다.

| 옵션 | 역할 |
|---|---|
| `--tools ""` | 파일 읽기·명령 실행 같은 기본 도구를 끔 |
| `--setting-sources ""` | 사용자·프로젝트 설정 파일을 읽지 않음 |
| `--strict-mcp-config` | 설정해 둔 MCP 서버를 쓰지 않음 |
| `--disable-slash-commands` | 스킬과 슬래시 명령을 끔 |
| `--no-session-persistence` | 대화 기록을 저장하지 않음 |

### 3. 요청과 응답

**3.1 텍스트 응답**

옵션 없이 실행하면 답만 출력합니다.

```bash
claude -p "다섯 단어로 인사해 줘"
```

```text
안녕하세요, 오늘도 좋은 하루 되세요!
```

**3.2 JSON 응답**

`--output-format json`을 붙이면 답과 실행 정보가 담긴 JSON 하나를 출력합니다.

```bash
claude -p "다섯 단어로 인사해 줘" --output-format json
```

아래는 응답에서 주요 필드만 남긴 것입니다.

```json
{
  "type": "result",
  "subtype": "success",
  "is_error": false,
  "result": "안녕하세요, 오늘도 좋은 하루 되세요!",
  "session_id": "0b289669-d6e4-4b1f-b49d-eaae603b7782",
  "num_turns": 1,
  "duration_ms": 1577,
  "total_cost_usd": 0.0061708
}
```

| 필드 | 내용 |
|---|---|
| `result` | 답 |
| `is_error` | 실패 여부 |
| `session_id` | 이어서 물을 때 `--resume`에 넣는 값 |
| `duration_ms` | 걸린 시간(밀리초) |
| `total_cost_usd` | 예상 비용(달러) |

**3.3 정해진 형식으로 받기**

`--json-schema`에 원하는 형식을 JSON 스키마로 넘기면, 그 형식에 맞춘 답이 `structured_output`에 담깁니다.

macOS·Linux 터미널에서는 아래처럼 요청합니다.

```bash
claude -p "사과의 색과 칼로리를 알려 줘" --output-format json --json-schema '{"type":"object","properties":{"color":{"type":"string"},"kcal":{"type":"number"}},"required":["color","kcal"]}'
```

Windows PowerShell에서는 스키마 안의 큰따옴표 앞에 `\`를 붙입니다.

```powershell
claude -p "사과의 색과 칼로리를 알려 줘" --output-format json --json-schema '{\"type\":\"object\",\"properties\":{\"color\":{\"type\":\"string\"},\"kcal\":{\"type\":\"number\"}},\"required\":[\"color\",\"kcal\"]}'
```

아래는 응답에서 주요 필드만 남긴 것입니다.

```json
{
  "type": "result",
  "subtype": "success",
  "is_error": false,
  "result": "{\"color\":\"빨간색 (품종에 따라 초록색·노란색도 있음)\",\"kcal\":52}",
  "structured_output": {
    "color": "빨간색 (품종에 따라 초록색·노란색도 있음)",
    "kcal": 52
  }
}
```

**3.4 실패했을 때**

실패하면 명령의 종료 코드가 0이 아니고, 응답의 `is_error`가 `true`가 됩니다. 오류 내용은 `result`에 담깁니다.

아래는 없는 모델 이름을 넣었을 때의 응답입니다. `subtype`은 `success`로 나오므로 성공 여부는 `is_error`로 판단합니다.

```json
{
  "type": "result",
  "subtype": "success",
  "is_error": true,
  "api_error_status": 404,
  "result": "There's an issue with the selected model (no-such-model). It may not exist or you may not have access to it. Run --model to pick a different model."
}
```

`--json-schema`를 쓴 요청에서 형식에 맞는 답을 만들지 못하면 `structured_output`이 없고, `subtype`이 `error_max_structured_output_retries`가 됩니다.

### 4. 앱에서 부르기

아래는 실제 앱 코드에서 쓰는 예시입니다. 두 언어 모두 추가 설치 없이 표준 라이브러리로 `claude` 명령을 실행하고, JSON 응답의 `structured_output`에서 답을 꺼냅니다.

Python은 아래처럼 부릅니다.

```python
import json
import subprocess

schema = {
    "type": "object",
    "properties": {"color": {"type": "string"}, "kcal": {"type": "number"}},
    "required": ["color", "kcal"],
}
run = subprocess.run(
    [
        "claude", "-p", "사과의 색과 칼로리를 알려 줘",
        "--system-prompt", "과일 정보를 알려 주는 도우미입니다.",
        "--json-schema", json.dumps(schema),
        "--output-format", "json",
        "--tools", "",
        "--setting-sources", "",
        "--strict-mcp-config",
        "--disable-slash-commands",
        "--no-session-persistence",
    ],
    capture_output=True, text=True, encoding="utf-8", check=True,
)
print(json.loads(run.stdout)["structured_output"])
```

Go는 아래처럼 부릅니다.

```go
package main

import (
	"encoding/json"
	"fmt"
	"os/exec"
)

const schema = `{"type":"object","properties":{"color":{"type":"string"},"kcal":{"type":"number"}},"required":["color","kcal"]}`

func main() {
	out, err := exec.Command("claude", "-p", "사과의 색과 칼로리를 알려 줘",
		"--system-prompt", "과일 정보를 알려 주는 도우미입니다.",
		"--json-schema", schema,
		"--output-format", "json",
		"--tools", "",
		"--setting-sources", "",
		"--strict-mcp-config",
		"--disable-slash-commands",
		"--no-session-persistence",
	).Output()
	if err != nil {
		panic(err)
	}
	var res struct {
		StructuredOutput struct {
			Color string  `json:"color"`
			Kcal  float64 `json:"kcal"`
		} `json:"structured_output"`
	}
	if err := json.Unmarshal(out, &res); err != nil {
		panic(err)
	}
	fmt.Println(res.StructuredOutput.Color, res.StructuredOutput.Kcal)
}
```

### 5. 참고사항

| 항목 | 내용 |
|---|---|
| 사용량 | 구독 계정으로 로그인해 쓰면 대화형 사용과 같은 구독 한도에서 차감됩니다. API 키(`ANTHROPIC_API_KEY`)로 쓰면 API 요금이 나갑니다. |
| 서버에서 쓰기 | 브라우저로 로그인할 수 없는 서버는 로그인된 PC에서 `claude setup-token`으로 1년짜리 토큰을 만들어 `CLAUDE_CODE_OAUTH_TOKEN` 환경 변수에 넣습니다. |
| 외부 제공 제품 | 다른 사람에게 제공하는 제품에는 claude.ai 로그인을 붙일 수 없습니다(사전 승인을 받은 경우 제외). API 키로 인증해야 합니다. |
| 대화 기록 | `-p`로 만든 대화는 `/resume` 목록과 `claude --continue`에 나오지 않습니다. `--resume <세션 ID>`로 이어 갑니다. |
