// API base URL
const API_BASE = 'https://www.omdbapi.com/?apikey=84367036';

// State kezelése
let allContent = [];
let filteredContent = [];
let favorites = JSON.parse(localStorage.getItem('movieFavorites')) || [];
let trash = JSON.parse(localStorage.getItem('movieTrash')) || [];

// DOM elemek - inicializálás később
let searchInput, searchBtn, movieGrid, movieModal, modalBody, closeModal;
let noResults, tabBtns, tabContents, favoriteCount, noFavorites, favoritesGrid;
let trashCount, noTrash, trashGrid;

// Kezdeti tartalmak lekérése - MIND (filmek, sorozatok, epizódok)
const initialSearchTerms = ['star', 'movie', 'action', 'drama', 'adventure', 'series', 'the office', 'breaking bad', 'game of thrones', 'marvel'];

// Inicializálás
document.addEventListener('DOMContentLoaded', () => {
    // DOM elemek inicializálása
    searchInput = document.getElementById('searchInput');
    searchBtn = document.getElementById('searchBtn');
    movieGrid = document.getElementById('movieGrid');
    movieModal = document.getElementById('movieModal');
    modalBody = document.getElementById('modalBody');
    closeModal = document.querySelector('.close');
    noResults = document.getElementById('noResults');
    tabBtns = document.querySelectorAll('.tab-btn');
    tabContents = document.querySelectorAll('.tab-content');
    favoriteCount = document.getElementById('favoriteCount');
    noFavorites = document.getElementById('noFavorites');
    favoritesGrid = document.getElementById('favoritesGrid');
    trashCount = document.getElementById('trashCount');
    noTrash = document.getElementById('noTrash');
    trashGrid = document.getElementById('trashGrid');
    emptyTrashBtn = document.getElementById('emptyTrashBtn');

    console.log('DOM elemek betöltve');
    loadInitialContent();
    updateFavoriteCount();
    updateTrashCount();
    setupEventListeners();
});

// Event listeners
function setupEventListeners() {
    searchBtn.addEventListener('click', handleSearch);
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSearch();
    });

    // Tab navigation
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabName = btn.getAttribute('data-tab');
            switchTab(tabName);
        });
    });

    // Modal bezárás
    closeModal.addEventListener('click', closeContentModal);
    window.addEventListener('click', (e) => {
        if (e.target === movieModal) closeContentModal();
    });

    // Empty trash button
    emptyTrashBtn.addEventListener('click', emptyTrash);
}

// Kezdeti tartalmak betöltése - MINDENFAJTA
async function loadInitialContent() {
    try {
        console.log('Tartalmak betöltésének kezdete...');
        movieGrid.innerHTML = '<p class="loading">Tartalmak betöltése...</p>';

        const promises = initialSearchTerms.map(term =>
            fetch(`${API_BASE}&s=${term}`)
                .then(res => res.json())
                .catch(err => {
                    console.error(`Hiba a "${term}" lekérésekor:`, err);
                    return { Search: [] };
                })
        );

        const results = await Promise.all(promises);
        console.log('API válaszok:', results);

        // Összes tartalom összegyűjtése és duplikátumok eltávolítása
        const contentSet = new Map();

        results.forEach((data, index) => {
            console.log(`Keresési term: "${initialSearchTerms[index]}" - Találatok:`, data.Search?.length || 0);
            if (data.Search) {
                data.Search.forEach(item => {
                    contentSet.set(item.imdbID, item);
                });
            }
        });

        allContent = Array.from(contentSet.values())
            .filter(item => item.Poster !== 'N/A')
            .sort(() => Math.random() - 0.5)
            .slice(0, 100); // Több tartalom

        console.log('Összes betöltött tartalom:', allContent.length);

        filteredContent = [...allContent];
        renderContent(filteredContent);
    } catch (error) {
        console.error('Hiba a tartalmak betöltésekor:', error);
        movieGrid.innerHTML = '<p class="error">Hiba a tartalmak betöltésekor. Kérjük, próbálja újra később.</p>';
    }
}

// Keresési funkció
async function handleSearch() {
    const searchTerm = searchInput.value.trim();
    if (!searchTerm) {
        filteredContent = [...allContent];
        renderContent(filteredContent);
        return;
    }

    try {
        movieGrid.innerHTML = '<p class="loading">Keresés folyamatban...</p>';
        const response = await fetch(`${API_BASE}&s=${searchTerm}`);
        const data = await response.json();

        if (data.Search) {
            filteredContent = data.Search.filter(item => item.Poster !== 'N/A');
            renderContent(filteredContent);
        } else {
            showNoResults();
        }
    } catch (error) {
        console.error('Keresési hiba:', error);
        movieGrid.innerHTML = '<p class="error">Keresési hiba. Kérjük, próbálja újra.</p>';
    }
}

// Tartalmak megjelenítése
function renderContent(items) {
    movieGrid.innerHTML = '';
    noResults.style.display = 'none';

    if (items.length === 0) {
        showNoResults();
        return;
    }

    items.forEach(item => {
        const card = createContentCard(item);
        movieGrid.appendChild(card);
    });
}

// Tartalom kártya létrehozása
function createContentCard(item) {
    const card = document.createElement('div');
    card.className = 'movie-card';
    const isFavorite = favorites.some(fav => fav.imdbID === item.imdbID);

    card.innerHTML = `
        <img src="${item.Poster}" alt="${item.Title}" class="movie-poster">
        <div class="movie-info">
            <h3 class="movie-title">${item.Title}</h3>
            <p class="movie-year">${item.Year}</p>
            <span class="movie-type">${item.Type}</span>
            <p class="movie-description">IMDB ID: ${item.imdbID}</p>
            <div class="card-actions">
                <button class="btn-favorite ${isFavorite ? 'added' : ''}" data-id="${item.imdbID}">
                    ${isFavorite ? '❤️ Hozzáadva' : '🤍 Hozzáadás'}
                </button>
                <button class="btn-delete" data-id="${item.imdbID}" title="Mozgatás a kukába">🗑️</button>
            </div>
        </div>
    `;

    // Event listeners
    card.querySelector('.movie-poster').addEventListener('click', () => {
        openContentModal(item);
    });

    const favoriteBtn = card.querySelector('.btn-favorite');
    favoriteBtn.addEventListener('click', () => {
        toggleFavorite(item, favoriteBtn);
    });

    const deleteBtn = card.querySelector('.btn-delete');
    deleteBtn.addEventListener('click', () => {
        moveToTrash(item);
    });

    return card;
}

// Kedvencek kezelése
function toggleFavorite(item, btn) {
    const index = favorites.findIndex(fav => fav.imdbID === item.imdbID);

    if (index > -1) {
        favorites.splice(index, 1);
        btn.textContent = '🤍 Hozzáadás';
        btn.classList.remove('added');
    } else {
        favorites.push(item);
        btn.textContent = '❤️ Hozzáadva';
        btn.classList.add('added');
    }

    localStorage.setItem('movieFavorites', JSON.stringify(favorites));
    updateFavoriteCount();
    renderFavorites();
}

// Kukába mozgatás
function moveToTrash(item) {
    // Hozzáadás a kukához, ha már nincs ott
    const alreadyInTrash = trash.some(t => t.imdbID === item.imdbID);
    if (!alreadyInTrash) {
        trash.push(item);
        localStorage.setItem('movieTrash', JSON.stringify(trash));
    }
    // Eltávolítás a kedvencekből (ha benne volt)
    favorites = favorites.filter(fav => fav.imdbID !== item.imdbID);
    localStorage.setItem('movieFavorites', JSON.stringify(favorites));

    // Eltávolítás a fő listákból (ne maradjon a kezdőlapon)
    allContent = allContent.filter(c => c.imdbID !== item.imdbID);
    filteredContent = filteredContent.filter(c => c.imdbID !== item.imdbID);

    updateTrashCount();
    updateFavoriteCount();

    // Frissítés az aktuális tabon
    const activeTab = document.querySelector('.tab-content.active');
    if (activeTab.id === 'home') {
        renderContent(filteredContent);
    } else if (activeTab.id === 'favorites') {
        renderFavorites();
    } else if (activeTab.id === 'trash') {
        renderTrash();
    }
}

// Végleges törlés a kukából
function permanentlyDeleteFromTrash(itemId) {
    trash = trash.filter(t => t.imdbID !== itemId);
    localStorage.setItem('movieTrash', JSON.stringify(trash));
    updateTrashCount();
    renderTrash();
}

// Visszahozás a kukából
function restoreFromTrash(item) {
    // Eltávolítás a kukából
    trash = trash.filter(t => t.imdbID !== item.imdbID);
    localStorage.setItem('movieTrash', JSON.stringify(trash));
    // Visszahelyezés a fő tartalom listákba (ha még nincs benne)
    const alreadyInAll = allContent.some(c => c.imdbID === item.imdbID);
    if (!alreadyInAll) {
        // beszúrjuk a tetejére, hogy azonnal látható legyen
        allContent.unshift(item);
    }

    const alreadyInFiltered = filteredContent.some(c => c.imdbID === item.imdbID);
    if (!alreadyInFiltered) {
        filteredContent.unshift(item);
    }

    // Update local UI state
    updateTrashCount();
    updateFavoriteCount();

    // Frissítjük a kuka nézetet (ha a felhasználó a kukát nézi)
    renderTrash();

    // Átváltunk a kezdőlapra, és frissítjük a tartalmat
    switchTab('home');
    renderContent(filteredContent);

    // Kiemeljük és odagörgetünk a visszaállított elemre
    highlightRestored(item.imdbID);
}

// Kiemeli és odagörget a visszaállított kártyához
function highlightRestored(imdbID) {
    // A kártyán a data-id attribútum a gombokon van, így megkeressük a hozzá tartozó gombot
    setTimeout(() => {
        const selector = `[data-id="${imdbID}"]`;
        const btn = document.querySelector(selector);
        if (!btn) return;
        const card = btn.closest('.movie-card');
        if (!card) return;

        // Görgetés és kiemelés
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.classList.add('card-restored');
        // Eltávolítjuk a kiemelést 2.5s után
        setTimeout(() => card.classList.remove('card-restored'), 2500);
    }, 150);
}

// Kedvencek megjelenítése
function renderFavorites() {
    favoritesGrid.innerHTML = '';
    noFavorites.style.display = 'none';

    if (favorites.length === 0) {
        noFavorites.style.display = 'block';
        return;
    }

    favorites.forEach(item => {
        const card = createContentCard(item);
        favoritesGrid.appendChild(card);
    });
}

// Kuka tartalmának megjelenítése
function renderTrash() {
    trashGrid.innerHTML = '';
    noTrash.style.display = 'none';

    if (trash.length === 0) {
        noTrash.style.display = 'block';
        return;
    }

    trash.forEach(item => {
        const card = document.createElement('div');
        card.className = 'movie-card';

        card.innerHTML = `
            <img src="${item.Poster}" alt="${item.Title}" class="movie-poster">
            <div class="movie-info">
                <h3 class="movie-title">${item.Title}</h3>
                <p class="movie-year">${item.Year}</p>
                <span class="movie-type">${item.Type}</span>
                <p class="movie-description">IMDB ID: ${item.imdbID}</p>
                <div class="card-actions">
                    <button class="btn-restore" data-id="${item.imdbID}">
                        ↩️ Vissza
                    </button>
                    <button class="btn-permanent-delete" data-id="${item.imdbID}">
                        🗑️ Törlés
                    </button>
                </div>
            </div>
        `;

        const restoreBtn = card.querySelector('.btn-restore');
        restoreBtn.addEventListener('click', () => {
            restoreFromTrash(item);
        });

        const deleteBtn = card.querySelector('.btn-permanent-delete');
        deleteBtn.addEventListener('click', () => {
            permanentlyDeleteFromTrash(item.imdbID);
        });

        trashGrid.appendChild(card);
    });
}

// Tab váltás
function switchTab(tabName) {
    // Tab gomb aktiválása
    tabBtns.forEach(btn => {
        btn.classList.remove('active');
        if (btn.getAttribute('data-tab') === tabName) {
            btn.classList.add('active');
        }
    });

    // Tab tartalom megjelenítése
    tabContents.forEach(content => {
        content.classList.remove('active');
    });
    document.getElementById(tabName).classList.add('active');

    // Megfelelő tartalom renderelése
    if (tabName === 'favorites') {
        renderFavorites();
    } else if (tabName === 'trash') {
        renderTrash();
    }
}

// Modal megnyitása
async function openContentModal(item) {
    try {
        const response = await fetch(`${API_BASE}&i=${item.imdbID}&plot=full`);
        const fullItem = await response.json();

        const isFavorite = favorites.some(fav => fav.imdbID === item.imdbID);

        modalBody.innerHTML = `
            <div style="display: flex; gap: 1.5rem;">
                <img src="${fullItem.Poster}" alt="${fullItem.Title}" 
                     style="width: 150px; border-radius: 8px; object-fit: cover;">
                <div style="flex: 1;">
                    <h2 style="color: var(--highlight); margin-bottom: 0.5rem;">${fullItem.Title}</h2>
                    
                    <div class="modal-detail">
                        <label>Év:</label>
                        <p>${fullItem.Year}</p>
                    </div>

                    <div class="modal-detail">
                        <label>Típus:</label>
                        <p>${fullItem.Type}</p>
                    </div>

                    <div class="modal-detail">
                        <label>Műfaj:</label>
                        <p>${fullItem.Genre || 'N/A'}</p>
                    </div>

                    <div class="modal-detail">
                        <label>Rendező:</label>
                        <p>${fullItem.Director || 'N/A'}</p>
                    </div>

                    <div class="modal-detail">
                        <label>Szereplők:</label>
                        <p>${fullItem.Actors || 'N/A'}</p>
                    </div>

                    <div class="modal-detail">
                        <label>IMDB Értékelés:</label>
                        <p style="color: var(--success); font-weight: bold;">
                            ${fullItem.imdbRating} / 10 (${fullItem.imdbVotes} szavazat)
                        </p>
                    </div>

                    <div class="modal-detail">
                        <label>Időtartam:</label>
                        <p>${fullItem.Runtime || 'N/A'}</p>
                    </div>
                </div>
            </div>

            <div class="modal-detail">
                <label>Leírás:</label>
                <p>${fullItem.Plot || 'Nincs elérhető leírás.'}</p>
            </div>

            <button style="width: 100%; padding: 0.8rem; margin-top: 1.5rem; 
                          background-color: var(--highlight); color: white; 
                          border: none; border-radius: 6px; cursor: pointer; font-weight: 600;
                          transition: all 0.3s ease;"
                    class="modal-favorite-btn"
                    data-id="${fullItem.imdbID}">
                ${isFavorite ? '❤️ Eltávolítás a kedvencekből' : '🤍 Hozzáadás a kedvencekhez'}
            </button>
        `;

        const modalFavoriteBtn = document.querySelector('.modal-favorite-btn');
        modalFavoriteBtn.addEventListener('click', () => {
            const btn = document.querySelector(`[data-id="${item.imdbID}"]`);
            if (btn) {
                toggleFavorite(item, btn);
            }
            closeContentModal();
        });

        movieModal.style.display = 'block';
    } catch (error) {
        console.error('Hiba a tartalom részletei betöltésekor:', error);
        modalBody.innerHTML = '<p class="error">Hiba a tartalom részletei betöltésekor.</p>';
        movieModal.style.display = 'block';
    }
}

// Modal bezárása
function closeContentModal() {
    movieModal.style.display = 'none';
}

// Nincs találat megjelenítése
function showNoResults() {
    noResults.style.display = 'block';
    movieGrid.innerHTML = '';
}

// Kedvencek száma frissítése
function updateFavoriteCount() {
    favoriteCount.textContent = favorites.length;
}

// Kuka száma frissítése
function updateTrashCount() {
    trashCount.textContent = trash.length;
}

// Összes törlése a kukából
function emptyTrash() {
    if (trash.length === 0) {
        alert('A kuka már üres!');
        return;
    }

    const confirmEmpty = confirm(`Biztosan törölni szeretné az összes elemet a kukából? (${trash.length} elem)`);
    if (confirmEmpty) {
        trash = [];
        localStorage.setItem('movieTrash', JSON.stringify(trash));
        updateTrashCount();
        renderTrash();
    }
}
