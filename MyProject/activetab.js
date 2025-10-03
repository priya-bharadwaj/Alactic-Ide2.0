document.addEventListener('DOMContentLoaded', () => {
  // --- DOM Elements ---
  const codeArea = document.querySelector('.code-area');
  const lineNumbers = document.querySelector('.line-numbers');
  const addTabBtn = document.querySelector('.add-tab');
  const newFileBtn = document.getElementById('newFileBtn');
  const saveFileBtn = document.getElementById('saveFileBtn');
  const openFileBtn = document.querySelector('button.btn:nth-of-type(3)');
  const themeToggleBtn = document.querySelector('button.btn:nth-of-type(5)');
  const searchBtn = document.querySelector('button.btn:nth-of-type(6)');
  const folderDiv = document.querySelector('.folder-name');
  const fileList = document.querySelector('.file-list');
  const STORAGE_PREFIX = 'alactic_';
  const THEME_STORAGE_KEY = 'alactic_theme';
  const LIGHT_THEME = 'light-theme';
  const DARK_THEME = 'dark-theme';

  // --- In-memory objects ---
  const tabContents = {};  // content of all tabs
  const savedFiles = {};   // files for explorer

  // --- Helper Functions ---
  function getTabName(tabEl) {
    if (!tabEl) return '';
    const clone = tabEl.cloneNode(true);
    const closeBtn = clone.querySelector('.close');
    if (closeBtn) closeBtn.remove();
    return clone.textContent.replace('{ }', '').trim();
  }

  function getNextUntitledNumber() {
    const existingNumbers = Array.from(document.querySelectorAll('.tab'))
      .map(getTabName)
      .map(name => {
        const match = name.match(/Untitled-(\d+)/);
        return match ? parseInt(match[1], 10) : 0;
      });
    let n = 1;
    while (existingNumbers.includes(n)) n++;
    return n;
  }

  function updateLineNumbers() {
    const lines = Math.max(1, codeArea.value.split('\n').length);
    lineNumbers.innerHTML = Array.from({ length: lines }, (_, i) => `<div>${i + 1}</div>`).join('');
  }

  function saveActiveToMemory() {
    const active = document.querySelector('.tab.active');
    if (!active) return;
    const name = getTabName(active);
    tabContents[name] = codeArea.value;
  }

  function getIcon(filename) {
    const ext = filename.split('.').pop().toLowerCase();
    switch (ext) {
      case 'js': return '🟨';
      case 'html': return '🟥';
      case 'css': return '🟦';
      case 'json': return '🟫';
      default: return '📄';
    }
  }

  // --- Tab Functions ---
  function switchTab(tabName) {
    const tabs = Array.from(document.querySelectorAll('.tab'));
    const target = tabs.find(t => getTabName(t) === tabName);
    if (!target) return;

    const active = document.querySelector('.tab.active');
    if (active && getTabName(active) !== tabName) {
      tabContents[getTabName(active)] = codeArea.value;
    }

    tabs.forEach(t => t.classList.remove('active'));
    target.classList.add('active');

    const fromMemory = tabContents[tabName];
    const fromStorage = localStorage.getItem(STORAGE_PREFIX + tabName);
    codeArea.value = (fromMemory !== undefined) ? fromMemory : (fromStorage || '');
    updateLineNumbers();
    codeArea.focus();
  }

  function attachTabEvents(tabEl) {
    if (!tabEl || tabEl.dataset.eventsAttached === '1') return;
    tabEl.dataset.eventsAttached = '1';

    // Click to switch tab
    tabEl.addEventListener('click', (e) => {
      if (e.target.closest('.close')) return;
      switchTab(getTabName(tabEl));
    });

    // Close button — works for all tabs
    const closeBtn = tabEl.querySelector('.close');
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const name = getTabName(tabEl);
        delete tabContents[name];
        delete savedFiles[name];
        localStorage.removeItem(STORAGE_PREFIX + name);
        tabEl.remove();
        const first = document.querySelector('.tab');
        if (first) switchTab(getTabName(first));
        else { codeArea.value = ''; updateLineNumbers(); }
        refreshFileList();
      });
    }

    // Double-click to rename tab — works for all tabs
    tabEl.addEventListener('dblclick', () => startRename(tabEl));
  }

  function startRename(tabEl) {
    const oldName = getTabName(tabEl);
    if (!oldName || tabEl.querySelector('input')) return;

    const input = document.createElement('input');
    input.type = 'text';
    input.value = oldName;
    input.style.width = Math.max(8, oldName.length + 3) + 'ch';
    tabEl.innerHTML = '';
    tabEl.appendChild(input);
    input.focus();
    input.select();

    function finishRename() {
      let newName = input.value.trim() || oldName;

      // Prevent duplicates
      const otherNames = Array.from(document.querySelectorAll('.tab'))
        .filter(t => t !== tabEl)
        .map(getTabName);
      if (newName !== oldName && otherNames.includes(newName)) {
        alert('A tab with this name already exists.');
        input.focus();
        return;
      }

      // Keep content
      tabContents[newName] = tabContents[oldName] || '';
      if (oldName in tabContents) delete tabContents[oldName];

      // Update localStorage
      const storedOld = localStorage.getItem(STORAGE_PREFIX + oldName);
      if (storedOld !== null) {
        localStorage.setItem(STORAGE_PREFIX + newName, storedOld);
        localStorage.removeItem(STORAGE_PREFIX + oldName);
      } else {
        localStorage.setItem(STORAGE_PREFIX + newName, codeArea.value);
      }

      tabEl.innerHTML = `{ } ${newName} <span class="close">○</span>`;
      tabEl.dataset.eventsAttached = '0';
      attachTabEvents(tabEl);

      // Switch tab if active
      const active = document.querySelector('.tab.active');
      if (active && getTabName(active) === oldName) switchTab(newName);
      refreshFileList();
    }

    input.addEventListener('blur', finishRename);
    input.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') input.blur();
      if (ev.key === 'Escape') {
        tabEl.innerHTML = `{ } ${oldName} <span class="close">○</span>`;
        tabEl.dataset.eventsAttached = '0';
        attachTabEvents(tabEl);
      }
    });
  }

  function createTabElement(name, content = '', makeActive = true) {
    const tab = document.createElement('div');
    tab.className = 'tab';
    tab.innerHTML = `{ } ${name} <span class="close">○</span>`;
    addTabBtn.insertAdjacentElement('beforebegin', tab);

    const stored = localStorage.getItem(STORAGE_PREFIX + name);
    tabContents[name] = stored !== null ? stored : content || '';

    if (makeActive) {
      const prev = document.querySelector('.tab.active');
      if (prev) prev.classList.remove('active');
      tab.classList.add('active');
      codeArea.value = tabContents[name] || '';
      updateLineNumbers();
      codeArea.focus();
    }

    attachTabEvents(tab);
    return tab;
  }

  function refreshTabs() {
    document.querySelectorAll('.tab').forEach(tab => {
      const name = getTabName(tab);
      tabContents[name] = tabContents[name] || '';
    });
  }

  function addNewTab() {
    const n = getNextUntitledNumber();
    createTabElement(`Untitled-${n}`, '', true);
  }

  // --- File Explorer ---
  function refreshFileList() {
    fileList.innerHTML = '';
    Object.keys(savedFiles).forEach(filename => {
      const li = document.createElement('li');
      li.className = 'file-item';
      li.innerHTML = `<span class="file-icon">${getIcon(filename)}</span> ${filename}`;

      const deleteBtn = document.createElement('button');
      deleteBtn.textContent = 'Delete';
      deleteBtn.className = 'delete-btn';
      deleteBtn.style.display = 'none';
      li.appendChild(deleteBtn);

      li.addEventListener('dblclick', () => {
        deleteBtn.style.display = deleteBtn.style.display === 'none' ? 'inline-block' : 'none';
      });
      li.addEventListener('click', () => {
        const tab = Array.from(document.querySelectorAll('.tab')).find(t => getTabName(t) === filename);
        if (tab) switchTab(filename);
      });

      deleteBtn.addEventListener('click', e => {
        e.stopPropagation();
        if (confirm(`Delete "${filename}"?`)) {
          delete savedFiles[filename];
          delete tabContents[filename];
          localStorage.removeItem(STORAGE_PREFIX + filename);
          refreshTabs();
          refreshFileList();
        }
      });

      fileList.appendChild(li);
    });
  }

  // --- Buttons ---
  addTabBtn.addEventListener('click', addNewTab);
  newFileBtn.addEventListener('click', addNewTab);

  saveFileBtn.addEventListener('click', () => {
    const activeTab = document.querySelector('.tab.active');
    if (!activeTab) return alert('No active tab!');
    const tabName = getTabName(activeTab);
    tabContents[tabName] = codeArea.value;
    savedFiles[tabName] = tabContents[tabName];
    localStorage.setItem(STORAGE_PREFIX + tabName, tabContents[tabName]);
    refreshFileList();
    alert(`Saved "${tabName}"`);
  });

  openFileBtn.addEventListener('click', () => {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.txt,.js,.html,.css,.json';
    fileInput.addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = event => {
        const content = event.target.result;
        const newName = file.name;
        const existingTab = Array.from(document.querySelectorAll('.tab')).find(t => getTabName(t) === newName);
        if (existingTab) switchTab(newName);
        else createTabElement(newName, content, true);
        codeArea.value = content;
        const activeTab = document.querySelector('.tab.active');
        if (activeTab) tabContents[getTabName(activeTab)] = content;
        refreshFileList();
      };
      reader.readAsText(file);
    });
    fileInput.click();
  });

  // --- CodeArea input & scroll ---
  codeArea.addEventListener('scroll', () => { lineNumbers.scrollTop = codeArea.scrollTop; });
  codeArea.addEventListener('input', () => {
    updateLineNumbers();
    const active = document.querySelector('.tab.active');
    if (active) tabContents[getTabName(active)] = codeArea.value;
  });

  // --- Load saved tabs from localStorage ---
  Object.keys(localStorage).forEach(key => {
    if (key.startsWith(STORAGE_PREFIX)) {
      const name = key.replace(STORAGE_PREFIX, '');
      tabContents[name] = localStorage.getItem(key);
      savedFiles[name] = tabContents[name];
      if (!Array.from(document.querySelectorAll('.tab')).some(t => getTabName(t) === name)) createTabElement(name, '', false);
    }
  });

  if (!document.querySelector('.tab.active')) addNewTab();
  refreshFileList();

  // --- Search Overlay ---
  const searchOverlay = document.createElement('div');
  searchOverlay.style.cssText = 'position:absolute;top:10px;right:10px;background:#fff;border:1px solid #ccc;padding:5px;display:none;z-index:1000;box-shadow:0 2px 8px rgba(0,0,0,0.2)';
  const searchInput = document.createElement('input');
  searchInput.type = 'text'; searchInput.placeholder = 'Search...'; searchInput.style.width='200px';
  const nextBtn = document.createElement('button'); nextBtn.innerText='Next';
  const closeBtn = document.createElement('button'); closeBtn.innerText='×'; closeBtn.style.marginLeft='5px';
  searchOverlay.appendChild(searchInput); searchOverlay.appendChild(nextBtn); searchOverlay.appendChild(closeBtn);
  document.body.appendChild(searchOverlay);

  let searchMatches = [], currentMatchIndex = 0;
  function highlightMatches() {
    const text = codeArea.value;
    const query = searchInput.value;
    if (!query) return [];
    const regex = new RegExp(query, 'gi');
    let matches = [];
    let match;
    while ((match = regex.exec(text)) !== null) {
      matches.push({ start: match.index, end: match.index + match[0].length });
    }
    return matches;
  }
  function goToMatch(index) {
    if (!searchMatches.length) return;
    const match = searchMatches[index];
    codeArea.focus();
    codeArea.setSelectionRange(match.start, match.end);
    const linesBefore = codeArea.value.substring(0, match.start).split('\n').length;
    const lineHeight = 18;
    codeArea.scrollTop = (linesBefore - 1) * lineHeight;
  }
  function showSearchBox() { searchOverlay.style.display='block'; searchInput.focus(); searchInput.select(); }
  function closeSearchBox() { searchOverlay.style.display='none'; searchMatches=[]; currentMatchIndex=0; }
  searchBtn.addEventListener('click', showSearchBox);
  document.addEventListener('keydown', (e) => { if (e.ctrlKey && e.key==='F5') { e.preventDefault(); showSearchBox(); } if (e.key==='Escape' && searchOverlay.style.display==='block') closeSearchBox(); });
  searchInput.addEventListener('input', () => { searchMatches = highlightMatches(); currentMatchIndex=0; if(searchMatches.length) goToMatch(currentMatchIndex); });
  nextBtn.addEventListener('click', () => { if (!searchMatches.length) return; currentMatchIndex = (currentMatchIndex + 1) % searchMatches.length; goToMatch(currentMatchIndex); });
  closeBtn.addEventListener('click', closeSearchBox);
  searchInput.addEventListener('keydown', (e) => { if(e.key==='Enter'){ e.preventDefault(); nextBtn.click(); } });
  document.addEventListener('keydown', (e)=>{ if(e.key==='F5') e.preventDefault(); });

  // --- Theme toggle ---
  function loadTheme() {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY) || LIGHT_THEME;
    document.body.classList.remove(LIGHT_THEME, DARK_THEME);
    document.body.classList.add(savedTheme);
  }
  function toggleTheme() {
    const current = document.body.classList.contains(DARK_THEME) ? DARK_THEME : LIGHT_THEME;
    const next = current === DARK_THEME ? LIGHT_THEME : DARK_THEME;
    document.body.classList.replace(current, next);
    localStorage.setItem(THEME_STORAGE_KEY, next);
  }
  themeToggleBtn.addEventListener('click', toggleTheme);
  loadTheme();

  alert('Alactic editor is open source. Visit');

  // --- Initial UI ---
  const existingActive = document.querySelector('.tab.active');
  if (existingActive) switchTab(getTabName(existingActive));
  updateLineNumbers();
});
// =============== Line Alignment / Indentation ===============
codeArea.addEventListener('keydown', function(e) {
  const start = this.selectionStart;
  const end = this.selectionEnd;
  const value = this.value;
  const before = value.substring(0, start);
  const after = value.substring(end);

  // Tab → insert 2 spaces (or "\t" if you want tab char)
  if (e.key === "Tab" && !e.shiftKey) {
    e.preventDefault();
    this.value = before + "  " + after; // 2 spaces
    this.selectionStart = this.selectionEnd = start + 2;
  }

  // Shift + Tab → remove 2 spaces if present
  if (e.key === "Tab" && e.shiftKey) {
    e.preventDefault();
    if (before.endsWith("  ")) {
      this.value = before.slice(0, -2) + after;
      this.selectionStart = this.selectionEnd = start - 2;
    }
  }

  // Enter → auto-indent
  if (e.key === "Enter") {
    e.preventDefault();
    // Get the current line before cursor
    const lineStart = before.lastIndexOf("\n") + 1;
    const currentLine = before.substring(lineStart);
    const indentMatch = currentLine.match(/^\s+/);
    const indent = indentMatch ? indentMatch[0] : "";
    this.value = before + "\n" + indent + after;
    this.selectionStart = this.selectionEnd = start + 1 + indent.length;
  }
});
/*
const statusLnCol = document.querySelector(".status-right .status-item:nth-child(1)");
const statusSpaces = document.querySelector(".status-right .status-item:nth-child(2)");
const statusLang = document.querySelector(".status-right .status-item:nth-child(3)");
const codeArea = document.querySelector(".code-area");

// Update line and column on cursor move
function updateLnCol() {
  const pos = codeArea.selectionStart; // caret position in text
  const textUptoPos = codeArea.value.substring(0, pos);
  const lines = textUptoPos.split("\n");
  const line = lines.length;
  const col = lines[lines.length - 1].length + 1;
  statusLnCol.textContent = `Ln ${line}, Col ${col}`;
}

// Example: spaces setting (you can change to 2, 4, or Tabs)
statusSpaces.textContent = "Spaces: 2";

// Example: detect language by extension of active tab
function updateLanguage(tabName) {
  if (!tabName) return;
  const ext = tabName.split(".").pop().toLowerCase();
  let lang = "Plain Text";
  if (ext === "js") lang = "JavaScript";
  else if (ext === "html") lang = "HTML";
  else if (ext === "css") lang = "CSS";
  else if (ext === "json") lang = "JSON";
  statusLang.textContent = lang;
}

// Event listeners
codeArea.addEventListener("click", updateLnCol);
codeArea.addEventListener("keyup", updateLnCol);
codeArea.addEventListener("input", updateLnCol);

// Call once initially
updateLnCol();

// Example: whenever you switch tabs in your editor, call this:
function onTabSwitch(tabName) {
  updateLanguage(tabName);
  updateLnCol();
}
*/
