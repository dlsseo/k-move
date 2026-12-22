const SERVICE_KEY = "295e31f548063581aa6bb3b99c245c4c688dc653f7d9f055a8b50b4f6e3611f0";
const BASE_URL = "https://apis.data.go.kr/B551011/KorService2";

const PLACEHOLDER_IMG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="250" viewBox="0 0 400 250">
      <rect width="400" height="250" fill="#e5e7eb"/>
      <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#6b7280" font-family="sans-serif" font-size="16">No Image</text>
    </svg>`
  );

const areaSelect = document.getElementById("areaSelect");
const contentTypeSelect = document.getElementById("contentTypeSelect");
const keywordInput = document.getElementById("keywordInput");
const searchBtn = document.getElementById("searchBtn");
const nearbyBtn = document.getElementById("nearbyBtn");
const randomBtn = document.getElementById("randomBtn");
const photoOnlyBtn = document.getElementById("photoOnlyBtn");
const bookmarkToggleBtn = document.getElementById("bookmarkToggleBtn");
const bookmarkCount = document.getElementById("bookmarkCount");
const statusMsg = document.getElementById("statusMsg");
const cardGrid = document.getElementById("cardGrid");

const courseCount = document.getElementById("courseCount");
const courseList = document.getElementById("courseList");
const openCourseMapBtn = document.getElementById("openCourseMapBtn");
const copyCourseBtn = document.getElementById("copyCourseBtn");
const clearCourseBtn = document.getElementById("clearCourseBtn");

const modal = document.getElementById("modal");
const modalClose = document.getElementById("modalClose");

let currentItems = [];
let showingBookmarks = false;
let photoOnly = false;
let draggedCourseIndex = null;

function getImageUrl(item) {
  return (item.firstimage || item.firstimage2 || "").replace(/^http:\/\//i, "https://");
}

function getVisibleItems(source) {
  if (!photoOnly) return source;
  return source.filter((item) => Boolean(getImageUrl(item)));
}

// --- 북마크 (localStorage) ---
function getBookmarks() {
  return JSON.parse(localStorage.getItem("tour_bookmarks") || "[]");
}
function saveBookmarks(list) {
  localStorage.setItem("tour_bookmarks", JSON.stringify(list));
  bookmarkCount.textContent = list.length;
}
function isBookmarked(contentid) {
  return getBookmarks().some((item) => item.contentid === contentid);
}
function toggleBookmark(item) {
  const list = getBookmarks();
  const exists = list.some((b) => b.contentid === item.contentid);
  const updated = exists
    ? list.filter((b) => b.contentid !== item.contentid)
    : [...list, item];
  saveBookmarks(updated);
  refreshView();
}

// --- 당일치기 여행 코스 (localStorage) ---
function getCourse() {
  return JSON.parse(localStorage.getItem("tour_course") || "[]");
}
function saveCourse(list) {
  localStorage.setItem("tour_course", JSON.stringify(list));
  courseCount.textContent = list.length;
  renderCourse();
  refreshView();
}
function isInCourse(contentid) {
  return getCourse().some((item) => item.contentid === contentid);
}
function toggleCourseItem(item) {
  const list = getCourse();
  const exists = list.some((c) => c.contentid === item.contentid);
  const updated = exists
    ? list.filter((c) => c.contentid !== item.contentid)
    : [...list, { contentid: item.contentid, title: item.title, addr1: item.addr1 || "주소 정보 없음" }];
  saveCourse(updated);
}
function moveCourseItem(index, direction) {
  const list = getCourse();
  const target = index + direction;
  if (target < 0 || target >= list.length) return;
  [list[index], list[target]] = [list[target], list[index]];
  saveCourse(list);
}
function reorderCourseItem(fromIndex, toIndex) {
  const list = getCourse();
  if (
    fromIndex === null ||
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= list.length ||
    toIndex >= list.length
  ) {
    return;
  }
  const [moved] = list.splice(fromIndex, 1);
  list.splice(toIndex, 0, moved);
  saveCourse(list);
}
function removeCourseItem(index) {
  const list = getCourse();
  list.splice(index, 1);
  saveCourse(list);
}
function renderCourse() {
  const list = getCourse();
  courseCount.textContent = list.length;
  courseList.innerHTML = "";

  if (!list.length) {
    courseList.innerHTML = `<li class="course-empty">카드에서 <strong>+ 코스 담기</strong>를 눌러 일정을 순서대로 추가해 보세요.</li>`;
    return;
  }

  list.forEach((item, idx) => {
    const q = encodeURIComponent(item.title);
    const li = document.createElement("li");
    li.className = "course-item";
    li.draggable = true;
    li.dataset.index = String(idx);
    li.innerHTML = `
      <div class="course-item-info">
        <span class="course-drag-handle" title="드래그해서 순서 변경" aria-label="드래그해서 순서 변경">⋮⋮</span>
        <span class="course-step">${idx + 1}</span>
        <div>
          <div class="course-title">${item.title}</div>
          <div class="course-addr">${item.addr1}</div>
        </div>
      </div>
      <div class="course-item-btns">
        <span class="course-map-links">
          <a class="naver" href="https://map.naver.com/p/search/${q}" target="_blank" rel="noopener noreferrer">N지도</a>
          <a class="kakao" href="https://map.kakao.com/link/search/${q}" target="_blank" rel="noopener noreferrer">K맵</a>
        </span>
        <button class="up-btn" ${idx === 0 ? "disabled" : ""}>▲</button>
        <button class="down-btn" ${idx === list.length - 1 ? "disabled" : ""}>▼</button>
        <button class="del-btn">삭제</button>
      </div>
    `;

    li.addEventListener("dragstart", (e) => {
      draggedCourseIndex = idx;
      li.classList.add("dragging");
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(idx));
      }
    });

    li.addEventListener("dragover", (e) => {
      e.preventDefault();
      if (draggedCourseIndex !== null && draggedCourseIndex !== idx) {
        li.classList.add("drag-over");
      }
    });

    li.addEventListener("dragleave", () => {
      li.classList.remove("drag-over");
    });

    li.addEventListener("drop", (e) => {
      e.preventDefault();
      li.classList.remove("drag-over");
      const from =
        draggedCourseIndex !== null
          ? draggedCourseIndex
          : Number(e.dataTransfer?.getData("text/plain"));
      reorderCourseItem(from, idx);
      draggedCourseIndex = null;
    });

    li.addEventListener("dragend", () => {
      draggedCourseIndex = null;
      courseList.querySelectorAll(".course-item").forEach((el) => {
        el.classList.remove("dragging", "drag-over");
      });
    });

    li.querySelector(".up-btn").addEventListener("click", () => moveCourseItem(idx, -1));
    li.querySelector(".down-btn").addEventListener("click", () => moveCourseItem(idx, 1));
    li.querySelector(".del-btn").addEventListener("click", () => removeCourseItem(idx));
    courseList.appendChild(li);
  });
}

function refreshView() {
  const base = showingBookmarks ? getBookmarks() : currentItems;
  const visible = getVisibleItems(base);
  const label = showingBookmarks ? `내가 찜한 여행지 ${base.length}곳` : `총 ${base.length}건의 결과를 찾았습니다.`;
  statusMsg.textContent = photoOnly ? `${label} (사진 있음 ${visible.length}건)` : label;
  renderCards(visible);
}

// --- TourAPI 조회 ---
async function requestTourApi(endpoint, extraParams = {}) {
  const params = new URLSearchParams({
    serviceKey: SERVICE_KEY,
    numOfRows: "20",
    pageNo: "1",
    MobileOS: "ETC",
    MobileApp: "TourPick",
    _type: "json",
    ...extraParams,
  });

  const res = await fetch(`${BASE_URL}${endpoint}?${params.toString()}`);
  if (!res.ok) throw new Error(`HTTP 오류: ${res.status}`);
  const data = await res.json();
  const rawItems = data?.response?.body?.items?.item;
  if (!rawItems) return [];
  return Array.isArray(rawItems) ? rawItems : [rawItems];
}

async function fetchTourData() {
  showingBookmarks = false;
  bookmarkToggleBtn.classList.remove("active");
  statusMsg.textContent = "데이터를 불러오는 중...";
  cardGrid.innerHTML = "";

  const areaCode = areaSelect.value;
  const contentTypeId = contentTypeSelect.value;
  const keyword = keywordInput.value.trim();
  const endpoint = keyword ? "/searchKeyword2" : "/areaBasedList2";

  const extraParams = { contentTypeId };
  if (areaCode) extraParams.areaCode = areaCode;
  if (keyword) extraParams.keyword = keyword;

  try {
    currentItems = await requestTourApi(endpoint, extraParams);
    refreshView();
  } catch (err) {
    console.error(err);
    statusMsg.textContent = "데이터를 불러오지 못했습니다. 인증키 또는 네트워크 상태를 확인해 주세요.";
  }
}

function fetchNearbyPlaces() {
  if (!navigator.geolocation) {
    alert("이 브라우저는 위치 정보를 지원하지 않습니다.");
    return;
  }

  showingBookmarks = false;
  bookmarkToggleBtn.classList.remove("active");
  statusMsg.textContent = "현재 위치를 확인하는 중...";
  cardGrid.innerHTML = "";

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const { latitude, longitude } = pos.coords;
      statusMsg.textContent = "내 주변 관광지를 불러오는 중...";
      try {
        currentItems = await requestTourApi("/locationBasedList2", {
          mapX: String(longitude),
          mapY: String(latitude),
          radius: "3000",
          arrange: "E",
          contentTypeId: contentTypeSelect.value,
        });
        refreshView();
      } catch (err) {
        console.error(err);
        statusMsg.textContent = "주변 관광지를 불러오지 못했습니다.";
      }
    },
    (err) => {
      console.error(err);
      statusMsg.textContent = "위치 권한이 거부되었거나 위치를 가져올 수 없습니다.";
    },
    { enableHighAccuracy: false, timeout: 8000 }
  );
}

function renderCards(items) {
  cardGrid.innerHTML = "";
  if (!items.length) {
    cardGrid.innerHTML = `<p style="color:#6b7280;">표시할 관광지가 없습니다.</p>`;
    return;
  }

  items.forEach((item) => {
    const imgUrl = getImageUrl(item) || PLACEHOLDER_IMG;
    const saved = isBookmarked(item.contentid);
    const added = isInCourse(item.contentid);

    const card = document.createElement("article");
    card.className = "card";
    card.innerHTML = `
      <img src="${imgUrl}" alt="${item.title}" loading="lazy" />
      <div class="card-body">
        <div class="card-title">${item.title}</div>
        <div class="card-addr">${item.addr1 || "주소 정보 없음"}</div>
        <div class="card-actions">
          <button class="course-add-btn ${added ? "added" : ""}">
            ${added ? "✓ 코스 담김" : "+ 코스 담기"}
          </button>
          <button class="bookmark-btn ${saved ? "saved" : ""}">
            ${saved ? "♥ 찜" : "♡ 찜"}
          </button>
        </div>
      </div>
    `;

    const imgEl = card.querySelector("img");
    imgEl.addEventListener("error", () => {
      imgEl.src = PLACEHOLDER_IMG;
    });

    card.querySelector(".course-add-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      toggleCourseItem(item);
    });
    card.querySelector(".bookmark-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      toggleBookmark(item);
    });
    card.addEventListener("click", () => openModal(item));
    cardGrid.appendChild(card);
  });
}

function openModal(item) {
  const modalImg = document.getElementById("modalImg");
  modalImg.src = getImageUrl(item) || PLACEHOLDER_IMG;
  modalImg.onerror = () => {
    modalImg.src = PLACEHOLDER_IMG;
  };
  document.getElementById("modalTitle").textContent = item.title;
  document.getElementById("modalAddr").textContent = `주소: ${item.addr1 || "정보 없음"} ${item.addr2 || ""}`;
  document.getElementById("modalTel").textContent = `전화: ${item.tel || "정보 없음"}`;

  const query = encodeURIComponent(item.title);
  document.getElementById("naverMapLink").href = `https://map.naver.com/p/search/${query}`;
  document.getElementById("kakaoMapLink").href = `https://map.kakao.com/link/search/${query}`;

  modal.classList.remove("hidden");
}

// --- 이벤트 리스너 ---
searchBtn.addEventListener("click", fetchTourData);
nearbyBtn.addEventListener("click", fetchNearbyPlaces);
randomBtn.addEventListener("click", () => {
  const candidates = getVisibleItems(showingBookmarks ? getBookmarks() : currentItems);
  if (!candidates.length) {
    alert("추천할 관광지가 없습니다. 먼저 검색해 보세요.");
    return;
  }
  const picked = candidates[Math.floor(Math.random() * candidates.length)];
  openModal(picked);
});
photoOnlyBtn.addEventListener("click", () => {
  photoOnly = !photoOnly;
  photoOnlyBtn.classList.toggle("active", photoOnly);
  refreshView();
});
keywordInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") fetchTourData();
});
bookmarkToggleBtn.addEventListener("click", () => {
  showingBookmarks = !showingBookmarks;
  bookmarkToggleBtn.classList.toggle("active", showingBookmarks);
  refreshView();
});
openCourseMapBtn?.addEventListener("click", () => {
  const list = getCourse();
  if (list.length < 2) {
    return alert("경로 보기는 코스에 2곳 이상 담았을 때 사용할 수 있습니다.");
  }
  const origin = encodeURIComponent(list[0].title);
  const destination = encodeURIComponent(list[list.length - 1].title);
  window.open(`https://map.naver.com/p/search/${origin}`, "_blank", "noopener,noreferrer");
  setTimeout(() => {
    window.open(`https://map.naver.com/p/search/${destination}`, "_blank", "noopener,noreferrer");
  }, 200);
});
copyCourseBtn.addEventListener("click", async () => {
  const list = getCourse();
  if (!list.length) return alert("먼저 코스에 관광지를 담아주세요.");
  const text =
    `[나만의 당일치기 여행 코스]\n` +
    list.map((item, i) => `${i + 1}. ${item.title} (${item.addr1})`).join("\n");
  try {
    await navigator.clipboard.writeText(text);
    alert("여행 코스가 클립보드에 복사되었습니다!");
  } catch {
    prompt("아래 일정을 복사하세요:", text);
  }
});
clearCourseBtn.addEventListener("click", () => {
  if (!getCourse().length) return;
  saveCourse([]);
});

modalClose.addEventListener("click", () => modal.classList.add("hidden"));
modal.addEventListener("click", (e) => {
  if (e.target === modal) modal.classList.add("hidden");
});

saveBookmarks(getBookmarks());
renderCourse();
fetchTourData();
