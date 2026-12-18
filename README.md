# 키워드보드

네이버 **검색어 트렌드 API**로 분야별 시드 키워드의 상대 검색량을 비교해 **Top 100**을 보여주는 웹 앱입니다. 블로그 글감·제목 후보를 고를 때 참고용입니다.

> 검색어 트렌드 API는 네이버 전체 “절대 인기순위”를 주지 않습니다.  
> 각 분야에 준비한 시드 키워드를 비교해 상대 지수가 높은 순으로 정렬합니다.

## 기능

- 오늘 / 최근 7일 / 최근 1달 기간 전환
- 전체 / PC / 모바일 기기 전환
- IT, 재테크, 생활, 건강, 여행, 교육, 콘텐츠, 맛집, 육아, 지역정보 분야
- 분야별 상대 검색량 Top 100
- 키워드 클릭 시 성별·연령대 비중(검색어 트렌드 필터 추정)
- API 키 없거나 실패 시 샘플 데이터 폴백

## 로컬 실행

```bash
npm install
npm run dev
```

## API 키

NAVER API HUB에서 **Data Lab → 검색어 트렌드** Application 키를 등록하세요.

- `NAVER_CLIENT_ID`
- `NAVER_CLIENT_SECRET`

## API

`GET /api/keywords?category={topicId}&period={today|7d|30d}&device={all|pc|mo}`
