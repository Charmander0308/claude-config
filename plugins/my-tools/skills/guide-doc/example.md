# LiteLLM 소개 및 설치 방법

### 1. LiteLLM 이란?

LiteLLM은 OpenAI·Anthropic·Gemini·Ollama·LM Studio 등 여러 LLM 제공처를 OpenAI API 형식 하나로 부르게 해 주는 오픈소스입니다.

![LiteLLM 흐름](arch/LiteLLM-flow.svg)

앱에서 AI를 부를 때마다 모델별 주소·키·요청 형식을 따로 맞추지 않아도 됩니다. 앱은 LiteLLM 한 곳에만 요청하고, LiteLLM은 알맞은 곳으로 보내줍니다.

#### 1.1 사용 방식

| 방식 | 형태 | 추천 상황 |
|---|---|---|
| AI 게이트웨이 | Docker로 띄우는 서버 + 관리 화면 | 여러 사람·여러 앱이 같이 쓰고, 키·예산·사용량을 한곳에서 관리할 때 |
| Python SDK | 코드에 넣는 라이브러리 (`uv add litellm`) | 내 파이썬 코드 하나에서만 여러 모델을 바꿔 가며 쓸 때 |

두 가지 방식이 있으며, 이 문서는 AI 게이트웨이를 기준으로 작성합니다.

### 2. LiteLLM 설치 방법

설치에 앞서 준비해야 하는 것은 다음과 같습니다.

| 항목 | 설명 |
|---|---|
| Docker Desktop | LiteLLM과 데이터베이스(PostgreSQL)를 컨테이너로 띄웁니다. |
| 연결할 모델 | 클라우드 모델의 API 키, 또는 로컬 모델과 그 실행 도구(LM Studio·Ollama 등) |

**2.1 Windows에서 설치**

PowerShell에서 아래 명령을 실행합니다.

```powershell
powershell -c "irm https://raw.githubusercontent.com/BerriAI/litellm/main/litellm/scripts/quickstart.ps1 | iex"
```

명령을 실행하면 터미널에 아래 순서로 화면이 나옵니다.

① 설치가 시작되고, Docker가 실행 중인지 확인합니다.

![설치 시작과 Docker 확인](shots/litellm-win-1-start.png)

② 파일을 저장할 폴더를 묻습니다. 추천 경로(`~\litellm-gateway`)가 선택된 상태에서 Enter를 누릅니다.

![설치 폴더 선택](shots/litellm-win-2-folder.png)

③ 설치 파일을 받고 키를 만든 뒤 LiteLLM을 띄웁니다. 포트 4000을 다른 프로그램이 쓰고 있으면 다음 빈 포트를 씁니다(사진에서는 4003).

![설치 진행](shots/litellm-win-3-progress.png)

④ 설치가 끝나면 관리 화면 주소와 로그인 정보가 나옵니다. 아이디는 `admin`입니다.

![설치 완료 안내](shots/litellm-win-4-running.png)

⑤ What next? 메뉴에서 Copy the admin password가 선택된 상태로 Enter를 누르면 관리자 비밀번호가 클립보드에 복사됩니다.

![관리자 비밀번호 복사](shots/litellm-win-5-copy.png)

⑥ 메뉴가 다시 나오면 Open the admin UI in your browser가 선택되어 있습니다. Enter를 누르면 브라우저에서 관리 화면이 열립니다. 로그인 화면에서 아이디 `admin`을 입력하고, 비밀번호에는 ⑤에서 복사한 값을 붙여 넣습니다.

![관리 화면 열기](shots/litellm-win-6-open.png)

⑦ 마지막으로 Done이 선택된 상태에서 Enter를 누르면 설치가 끝납니다.

![설치 종료](shots/litellm-win-7-done.png)

**2.2 macOS·Linux에서 설치**

터미널에서 아래 명령을 실행합니다.

```bash
mkdir -p ~/litellm && cd ~/litellm
curl -sSLO https://github.com/BerriAI/litellm/raw/main/litellm/deploy/docker/docker-compose.quickstart.yml
printf 'LITELLM_MASTER_KEY=sk-%s\nLITELLM_SALT_KEY=sk-%s\nLITELLM_BIND=127.0.0.1:\n' "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" > .env
docker compose -f docker-compose.quickstart.yml up -d
```

명령은 아래 순서로 실행됩니다.

① 설치 폴더(`~/litellm`)를 만들고 그 안으로 들어갑니다. 설치 파일이 모두 이 폴더에 저장됩니다.

② 공식 compose 파일을 받습니다. LiteLLM(포트 4000)과 PostgreSQL 구성이 들어 있습니다.

③ 관리자 비밀번호로 쓰는 마스터 키와 API 키 암호화에 쓰는 솔트 키를 무작위로 만들어 `.env`에 저장합니다. 설치한 PC에서만 접속되게 하는 설정(`LITELLM_BIND=127.0.0.1:`)도 함께 저장합니다. 이 단계에서는 화면에 아무것도 나오지 않습니다.

④ LiteLLM과 PostgreSQL을 백그라운드로 띄웁니다. 처음에는 이미지를 받느라 1~2분 걸립니다. 마지막 두 줄이 Healthy, Started로 나오면 설치가 끝난 것입니다.

![컨테이너 실행 완료](shots/litellm-linux-1-up.png)

⑤ 아래 명령으로 관리자 비밀번호를 확인합니다. 출력된 줄에서 `LITELLM_MASTER_KEY=` 뒤의 `sk-`로 시작하는 값 전체가 비밀번호입니다.

```bash
grep LITELLM_MASTER_KEY ~/litellm/.env
```

⑥ 브라우저에서 `http://localhost:4000/ui`를 엽니다. 로그인 화면에서 아이디 `admin`을 입력하고, 비밀번호에는 ⑤에서 확인한 값을 넣습니다.

**2.3 다른 PC에서 접속하기**

2.1과 2.2 모두 처음에는 설치한 PC에서만 접속할 수 있습니다. 다른 PC에서도 쓰려면 `.env`에서 `LITELLM_BIND=127.0.0.1:` 줄을 지우고 다시 띄웁니다. 이렇게 열면 비밀번호와 키가 암호화되지 않은 HTTP로 오갑니다. 아래 명령은 HTTPS를 설정하지 않으므로, 여러 사람이 쓸 때는 HTTPS를 따로 적용하는 것을 권장합니다.

2.1로 설치했다면 PowerShell에서 실행합니다.

```powershell
cd ~\litellm-gateway
(Get-Content .env) | Where-Object { $_ -notmatch '^LITELLM_BIND=' } | Set-Content .env
.\litellm-gateway.cmd restart
```

2.2로 설치했다면 터미널에서 실행합니다.

```bash
cd ~/litellm
sed -i '/^LITELLM_BIND=/d' .env
docker compose -f docker-compose.quickstart.yml up -d
```

다른 PC에서는 `http://<설치한 PC 주소>:4000/ui`로 접속합니다. 2.1에서 포트가 바뀌었다면 4000 대신 그 번호를 넣습니다.

**2.4 설치 확인**

① 관리 화면 로그인

`http://localhost:4000/ui`를 엽니다.

- 아이디: `admin`
- 비밀번호: `.env`의 `LITELLM_MASTER_KEY` 값

② 모델 추가

Models + Endpoints → Add Model로 이동합니다.

클라우드 모델은 아래 순서로 추가합니다.

1. 제공처를 고르고 API 키를 넣습니다.
2. Test Connect를 누릅니다.
3. Add Model을 누릅니다.

로컬 모델은 먼저 실행 도구(LM Studio·Ollama 등)에서 모델을 불러오고 서버를 켠 뒤, 아래 값을 넣습니다.

| 항목 | 값 |
|---|---|
| 제공처 | 제공처 명 |
| 모델 | `<제공처>/<모델명>` |
| API Base | `http://host.docker.internal:<포트>/v1` |

LM Studio 기준, 제공처는 Lm Studio, 모델은 `lm_studio/google/gemma-4-e4b`, API Base는 `http://host.docker.internal:1234/v1`을 넣습니다(Ollama는 `/v1`을 붙이지 않습니다).

LiteLLM은 Docker 안에서 돌기 때문에 `localhost` 대신 `host.docker.internal`로 내 PC를 가리킵니다.

값을 넣은 뒤 Test Connect를 누르면 연결 결과가 나옵니다.

![연결 시험 성공](shots/litellm-ui-1-test-connect.png)

Add Model을 누르면 Deployed Models 탭에 모델이 추가됩니다.

![추가된 모델 목록](shots/litellm-ui-2-models.png)

**③ 시험**

Playground에서 모델을 고르고 메시지를 보냅니다. 응답 시간과 토큰 수가 같이 나오며, 오른쪽 Code 탭에서 같은 요청을 코드로 볼 수 있습니다.

![Playground 시험](shots/litellm-ui-3-playground.png)

**④ 가상 키 만들기**

Virtual Keys → + Create New Key를 누릅니다.

Key Name에 키 이름을 넣고(필수), Models에서 이 키로 쓸 모델을 고릅니다. 예산을 정하려면 Optional Settings를 펼쳐 Max Budget (USD)에 금액을 넣습니다.

Create Key를 누르면 키가 만들어집니다. 키는 만들 때 한 번만 보이므로 바로 복사해 둡니다.

Models에서 All Proxy Models를 고르면 지금 등록된 모델뿐 아니라 나중에 추가하는 모델도 모두 쓸 수 있습니다. (Models를 비워 두어도 같습니다.)

특정 모델만 허용하려면 모델을 하나씩 고릅니다. 그러면 나중에 다른 모델을 추가해도 이 키로는 쓸 수 없습니다.

팀을 고른 경우에는 이 항목 대신 All Team Models가 나옵니다.

![가상 키 목록](shots/litellm-ui-4-virtual-keys.png)

**⑤ 내 앱에서 부르기**

`model`에는 ②에서 정한 모델 이름을 넣습니다. 만약 포트가 다르다면 주소의 4000을 해당 포트로 바꿉니다.

아래 두 개는 터미널에서 간단히 시험하는 명령입니다.

Windows PowerShell에서 시험할 때는 아래 명령을 실행합니다.

```powershell
$body = @{ model = '<등록한 모델 이름>'; messages = @(@{ role = 'user'; content = '다섯 단어로 인사해 줘' }) } | ConvertTo-Json -Depth 5
$r = Invoke-WebRequest -UseBasicParsing -Uri http://localhost:4000/v1/chat/completions -Method Post -Headers @{ Authorization = 'Bearer sk-<가상 키>' } -ContentType 'application/json; charset=utf-8' -Body $body
([Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray()) | ConvertFrom-Json).choices[0].message.content
```

macOS·Linux 터미널에서 시험할 때는 아래 명령을 실행합니다.

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer sk-<가상 키>" \
  -H "Content-Type: application/json" \
  -d '{"model": "<등록한 모델 이름>", "messages": [{"role": "user", "content": "다섯 단어로 인사해 줘"}]}'
```

아래는 실제 앱 코드에서 쓰는 예시입니다.

앱 코드에서는 OpenAI 공식 SDK를 쓰고, 주소만 게이트웨이로 바꿉니다.

Python(3.10 이상)은 `pip install openai`로 설치한 뒤 아래처럼 부릅니다.

```python
from openai import OpenAI

client = OpenAI(
    base_url="http://localhost:4000/v1",
    api_key="sk-<가상 키>",
)

completion = client.chat.completions.create(
    model="<등록한 모델 이름>",
    messages=[{"role": "user", "content": "다섯 단어로 인사해 줘"}],
)
print(completion.choices[0].message.content)
```

Go(1.26 이상)는 `go get -u 'github.com/openai/openai-go/v3@v3.104.0'`로 설치한 뒤 아래처럼 부릅니다.

```go
package main

import (
	"context"

	"github.com/openai/openai-go/v3"
	"github.com/openai/openai-go/v3/option"
)

func main() {
	client := openai.NewClient(
		option.WithBaseURL("http://localhost:4000/v1"),
		option.WithAPIKey("sk-<가상 키>"),
	)

	chatCompletion, err := client.Chat.Completions.New(context.TODO(), openai.ChatCompletionNewParams{
		Messages: []openai.ChatCompletionMessageParamUnion{
			openai.UserMessage("다섯 단어로 인사해 줘"),
		},
		Model: "<등록한 모델 이름>",
	})
	if err != nil {
		panic(err)
	}
	println(chatCompletion.Choices[0].Message.Content)
}
```

Java(8 이상)는 Gradle에 `implementation("com.openai:openai-java:4.110.0")`을 추가한 뒤 아래처럼 부릅니다.

```java
import com.openai.client.OpenAIClient;
import com.openai.client.okhttp.OpenAIOkHttpClient;
import com.openai.models.chat.completions.ChatCompletionCreateParams;

OpenAIClient client = OpenAIOkHttpClient.builder()
    .baseUrl("http://localhost:4000/v1")
    .apiKey("sk-<가상 키>")
    .build();

ChatCompletionCreateParams params = ChatCompletionCreateParams.builder()
    .addUserMessage("다섯 단어로 인사해 줘")
    .model("<등록한 모델 이름>")
    .build();

client.chat().completions().create(params).choices().stream()
    .flatMap(choice -> choice.message().content().stream())
    .forEach(System.out::println);
```
