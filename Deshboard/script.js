const BACKEND_URL = (window.PORTFOLIO_CONFIG && window.PORTFOLIO_CONFIG.BACKEND_BASE_URL)
    || "https://bortfolio-backend.vercel.app";
const API_BASE_URL = `${BACKEND_URL}/api`;
const DEFAULT_PROJECT_IMAGE = "../Assets/1.jpg";
const PROJECTS_CACHE_KEY = "rumon_projects_cache_v1";
const CATEGORIES_CACHE_KEY = "rumon_categories_cache_v1";

const state = {
    currentPage: "home",
    editingProjectId: null,
    editingCategoryId: null,
    projects: [],
    categories: [],
    imageChanged: false,
    imageProcessingPromise: null,
    subModalContext: null // { mode: 'add' | 'rename', categoryId, oldName }
};

const dom = {
    navItems: Array.from(document.querySelectorAll(".nav-item[data-page]")),
    sections: Array.from(document.querySelectorAll(".content-section")),
    pageTitle: document.getElementById("page-title"),
    projectCount: document.getElementById("project-count"),
    categoryCount: document.getElementById("category-count"),
    backendStatus: document.getElementById("backend-status"),
    storageMode: document.getElementById("storage-mode"),

    // Project form
    projectForm: document.getElementById("project-form"),
    projectSubmit: document.getElementById("project-submit"),
    projectFormTitle: document.getElementById("project-form-title"),
    projectCancelEdit: document.getElementById("project-cancel-edit"),
    projectList: document.getElementById("project-list"),
    projectCategory: document.getElementById("project-category"),
    projectSubCategory: document.getElementById("project-subcategory"),
    projectImageFile: document.getElementById("project-image-file"),
    projectImageUrl: document.getElementById("project-image-url"),
    previewProjectImg: document.getElementById("preview-project-img"),
    previewProjectCategory: document.getElementById("preview-project-category"),
    previewProjectName: document.getElementById("preview-project-name"),
    previewProjectDesc: document.getElementById("preview-project-desc"),
    previewProjectTech: document.getElementById("preview-project-tech"),

    // Inline quick add controls
    quickAddCategoryBtn: document.getElementById("quick-add-category-btn"),
    quickCategoryBox: document.getElementById("quick-category-box"),
    quickCategoryInput: document.getElementById("quick-category-input"),
    quickCategorySave: document.getElementById("quick-category-save"),
    quickCategoryCancel: document.getElementById("quick-category-cancel"),

    quickAddSubBtn: document.getElementById("quick-add-subcategory-btn"),
    quickSubBox: document.getElementById("quick-subcategory-box"),
    quickSubInput: document.getElementById("quick-subcategory-input"),
    quickSubSave: document.getElementById("quick-subcategory-save"),
    quickSubCancel: document.getElementById("quick-subcategory-cancel"),

    // Categories section
    categoryForm: document.getElementById("category-form"),
    categoryFormTitle: document.getElementById("category-form-title"),
    categoryNameInput: document.getElementById("cat-name"),
    categorySubsInput: document.getElementById("cat-subcategories"),
    categorySubmit: document.getElementById("category-submit"),
    categoryCancelEdit: document.getElementById("category-cancel-edit"),
    categoryList: document.getElementById("category-list"),

    // Subcategory modal
    subModal: document.getElementById("sub-modal"),
    subModalTitle: document.getElementById("sub-modal-title"),
    subModalLabel: document.getElementById("sub-modal-label"),
    subModalInput: document.getElementById("sub-modal-input"),
    subModalSave: document.getElementById("sub-modal-save"),
    subModalCancel: document.getElementById("sub-modal-cancel"),

    logoutBtn: document.getElementById("logout-btn"),
    adminName: document.getElementById("admin-display-name")
};

function escapeHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function toTags(value) {
    if (!value || !value.trim()) return [];
    return value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
}

function setBusy(button, busyText, normalText, busy) {
    button.disabled = busy;
    button.innerText = busy ? busyText : normalText;
}

let toastTimer = null;
function showToast(message, type = "success") {
    let toast = document.getElementById("dashboard-toast");
    if (!toast) {
        toast = document.createElement("div");
        toast.id = "dashboard-toast";
        toast.className = "dashboard-toast";
        document.body.appendChild(toast);
    }
    const icon = type === "error"
        ? '<i class="fas fa-exclamation-circle" style="color:#ef4444;"></i>'
        : '<i class="fas fa-check-circle" style="color:#10b981;"></i>';
    toast.className = `dashboard-toast ${type}`;
    toast.innerHTML = `${icon}<span>${escapeHtml(message)}</span>`;
    requestAnimationFrame(() => toast.classList.add("show"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function syncCache(key, data) {
    try {
        localStorage.setItem(key, JSON.stringify({
            ts: Date.now(),
            data: Array.isArray(data) ? data : []
        }));
    } catch (e) {
        try { localStorage.removeItem(key); } catch (_) {}
    }
}

function readCache(key) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed?.data) ? parsed.data : null;
    } catch (e) {
        return null;
    }
}

function getAuthHeaders(extra = {}) {
    const token = localStorage.getItem("adminToken");
    return {
        ...extra,
        ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
}

function forceLogout() {
    localStorage.removeItem("adminToken");
    localStorage.removeItem("adminUser");
    window.location.href = "login.html";
}

function handleUnauthorized(response) {
    if (response && response.status === 401) {
        showToast("Session expired. Please log in again.", "error");
        setTimeout(forceLogout, 600);
        return true;
    }
    return false;
}

function resolveImageUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== "string") return "";
    const trimmed = rawUrl.trim();
    if (!trimmed) return "";
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("data:")) return trimmed;
    if (trimmed.startsWith("Assets/") || trimmed.startsWith("./Assets/")) return `../${trimmed.replace(/^\.\//, "")}`;
    if (trimmed.startsWith("/uploads/")) return `${BACKEND_URL}${trimmed}`;
    if (trimmed.startsWith("uploads/")) return `${BACKEND_URL}/${trimmed}`;
    return trimmed;
}

async function parseJsonSafe(response) {
    try {
        return await response.json();
    } catch (error) {
        return null;
    }
}

// Fast client-side image compression (~20ms)
function compressImageFile(file, maxWidth = 1200, quality = 0.82) {
    return new Promise((resolve, reject) => {
        if (!file) return resolve("");

        if (file.type === "image/gif" && file.size < 1024 * 1024) {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target?.result || "");
            reader.onerror = () => reject(new Error("Failed to read image file."));
            reader.readAsDataURL(file);
            return;
        }

        const objectUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            try {
                let { width, height } = img;
                if (width > maxWidth) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                }
                const canvas = document.createElement("canvas");
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0, width, height);

                let dataUrl = canvas.toDataURL("image/webp", quality);
                if (!dataUrl.startsWith("data:image/webp")) {
                    dataUrl = canvas.toDataURL("image/jpeg", quality);
                }
                URL.revokeObjectURL(objectUrl);
                resolve(dataUrl);
            } catch (err) {
                URL.revokeObjectURL(objectUrl);
                reject(err);
            }
        };
        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error("Invalid image file selected."));
        };
        img.src = objectUrl;
    });
}

async function verifySession() {
    const token = localStorage.getItem("adminToken");
    if (!token) {
        forceLogout();
        return false;
    }
    try {
        const response = await fetch(`${API_BASE_URL}/auth/me`, {
            headers: getAuthHeaders(),
            cache: "no-store"
        });
        if (handleUnauthorized(response)) return false;
        return response.ok;
    } catch (error) {
        return true;
    }
}

async function fetchBackendHealth() {
    if (!dom.backendStatus || !dom.storageMode) return;
    try {
        const response = await fetch(`${API_BASE_URL}/health`, { cache: "no-store" });
        const data = await parseJsonSafe(response);
        if (!response.ok || !data) throw new Error("Health check failed");

        const isConnected = data.databaseState === "Connected";
        dom.backendStatus.innerText = isConnected ? "Online" : (data.storageMode === "local-json" ? "Local Mode" : "DB Offline");
        dom.backendStatus.style.color = isConnected ? "#10b981" : (data.storageMode === "local-json" ? "#f59e0b" : "#ef4444");
        dom.storageMode.innerText = isConnected
            ? "MongoDB Connected"
            : (data.storageMode === "local-json" ? "Local JSON Fallback" : (data.dbError || "MongoDB Disconnected"));
    } catch (error) {
        dom.backendStatus.innerText = "Offline";
        dom.backendStatus.style.color = "#ef4444";
        dom.storageMode.innerText = "Cannot reach backend API";
    }
}

// =========================================================
// Category & Subcategory Dropdown + Table Synchronization
// =========================================================
function populateCategoryDropdowns(selectedCategory = null, selectedSubCategory = null) {
    if (!dom.projectCategory || !dom.projectSubCategory) return;

    const currentCat = selectedCategory !== null ? selectedCategory : dom.projectCategory.value;
    const currentSub = selectedSubCategory !== null ? selectedSubCategory : dom.projectSubCategory.value;

    const options = [];
    if (state.categories.length === 0) {
        options.push(`<option value="General">General</option>`);
    } else {
        state.categories.forEach((cat) => {
            options.push(`<option value="${escapeHtml(cat.name)}">${escapeHtml(cat.name)}</option>`);
        });
        if (currentCat && !state.categories.some((c) => c.name === currentCat)) {
            options.push(`<option value="${escapeHtml(currentCat)}">${escapeHtml(currentCat)}</option>`);
        }
    }

    dom.projectCategory.innerHTML = options.join("");
    if (currentCat && Array.from(dom.projectCategory.options).some((o) => o.value === currentCat)) {
        dom.projectCategory.value = currentCat;
    }

    populateSubCategoryOptions(dom.projectCategory.value, currentSub);
    updateProjectPreview();
}

function populateSubCategoryOptions(categoryName, selectedSub = "") {
    if (!dom.projectSubCategory) return;

    const cat = state.categories.find((c) => c.name === categoryName);
    const subs = Array.isArray(cat?.subCategories) ? cat.subCategories : [];

    const options = [`<option value="">-- None --</option>`];
    subs.forEach((sub) => {
        options.push(`<option value="${escapeHtml(sub)}">${escapeHtml(sub)}</option>`);
    });

    if (selectedSub && !subs.includes(selectedSub)) {
        options.push(`<option value="${escapeHtml(selectedSub)}">${escapeHtml(selectedSub)}</option>`);
    }

    dom.projectSubCategory.innerHTML = options.join("");
    dom.projectSubCategory.value = selectedSub || "";
    updateProjectPreview();
}

function renderCategoryTable(categories) {
    if (dom.categoryCount) {
        dom.categoryCount.innerText = Array.isArray(categories) ? categories.length : 0;
    }
    if (!dom.categoryList) return;

    if (!Array.isArray(categories) || categories.length === 0) {
        dom.categoryList.innerHTML = `<tr><td colspan="3">No categories yet. Create your first category above.</td></tr>`;
        return;
    }

    dom.categoryList.innerHTML = categories
        .map((cat) => {
            const safeId = escapeHtml(cat._id);
            const safeName = escapeHtml(cat.name);
            const subs = Array.isArray(cat.subCategories) ? cat.subCategories : [];

            const chipsHtml = subs.map((sub) => `
                <span class="sub-chip">
                    <span>${escapeHtml(sub)}</span>
                    <button type="button" class="sub-chip-action" data-rename-sub-cat="${safeId}" data-rename-sub-name="${escapeHtml(sub)}" title="Rename subcategory">
                        <i class="fas fa-pen"></i>
                    </button>
                    <button type="button" class="sub-chip-action delete" data-delete-sub-cat="${safeId}" data-delete-sub-name="${escapeHtml(sub)}" title="Delete subcategory">
                        <i class="fas fa-times"></i>
                    </button>
                </span>
            `).join("");

            const addSubBtn = `
                <button type="button" class="quick-add-trigger" data-add-sub-cat="${safeId}" data-add-sub-cat-name="${safeName}">
                    <i class="fas fa-plus"></i> Add Sub
                </button>
            `;

            return `
                <tr>
                    <td style="font-weight: 600;">${safeName}</td>
                    <td>
                        <div class="sub-chip-list">
                            ${chipsHtml || '<span style="color:var(--text-muted);font-size:0.82rem;">No subcategories</span>'}
                            ${addSubBtn}
                        </div>
                    </td>
                    <td class="actions-cell">
                        <button type="button" class="btn btn-primary" data-edit-category="${safeId}" style="padding: 0.4rem 0.8rem; font-size: 0.8rem; background-color: #b057d5; border-color: #b057d5;" title="Edit category">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button type="button" class="btn btn-danger" data-delete-category="${safeId}" style="padding: 0.4rem 0.8rem; font-size: 0.8rem;" title="Delete category">
                            <i class="fas fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `;
        })
        .join("");
}

async function fetchCategories() {
    try {
        const response = await fetch(`${API_BASE_URL}/categories`, { cache: "no-store" });
        const data = await parseJsonSafe(response);
        if (!response.ok) throw new Error(data?.message || "Failed to load categories");
        state.categories = Array.isArray(data) ? data : [];
        syncCache(CATEGORIES_CACHE_KEY, state.categories);
        renderCategoryTable(state.categories);
        populateCategoryDropdowns();
    } catch (error) {
        if (state.categories.length === 0 && dom.categoryList) {
            dom.categoryList.innerHTML = `<tr><td colspan="3">${escapeHtml(error.message || "Failed to load categories.")}</td></tr>`;
        }
    }
}

async function handleCategorySubmit(event) {
    event.preventDefault();
    event.stopPropagation();

    const name = dom.categoryNameInput.value.trim();
    const subCategories = toTags(dom.categorySubsInput.value);

    if (!name) {
        showToast("Please enter a category name.", "error");
        return;
    }

    const isEdit = !!state.editingCategoryId;
    setBusy(dom.categorySubmit, isEdit ? "Updating..." : "Creating...", isEdit ? "Update Category" : "Create Category", true);

    try {
        const url = isEdit ? `${API_BASE_URL}/categories/${state.editingCategoryId}` : `${API_BASE_URL}/categories`;
        const method = isEdit ? "PUT" : "POST";

        const response = await fetch(url, {
            method,
            headers: getAuthHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify({ name, subCategories })
        });
        if (handleUnauthorized(response)) return;

        const saved = await parseJsonSafe(response);
        if (!response.ok || !saved) {
            throw new Error(saved?.message || (isEdit ? "Failed to update category" : "Failed to create category"));
        }

        if (isEdit) {
            const idx = state.categories.findIndex((c) => String(c._id) === String(state.editingCategoryId));
            if (idx !== -1) state.categories[idx] = saved;
            else state.categories.push(saved);
            cancelEditCategory();
            showToast("Category updated!");
            // Refresh projects in background in case category rename cascaded
            fetchProjects();
        } else {
            state.categories.push(saved);
            dom.categoryForm.reset();
            showToast("Category created!");
        }

        syncCache(CATEGORIES_CACHE_KEY, state.categories);
        renderCategoryTable(state.categories);
        populateCategoryDropdowns();
    } catch (error) {
        if (error.message !== "Session expired") {
            showToast(error.message || "Category operation failed.", "error");
        }
    } finally {
        const stillEditing = !!state.editingCategoryId;
        setBusy(dom.categorySubmit, stillEditing ? "Updating..." : "Creating...", stillEditing ? "Update Category" : "Create Category", false);
    }
}

function startEditCategory(id) {
    const cat = state.categories.find((c) => String(c._id) === String(id));
    if (!cat) return;

    state.editingCategoryId = id;
    dom.categoryNameInput.value = cat.name || "";
    dom.categorySubsInput.value = Array.isArray(cat.subCategories) ? cat.subCategories.join(", ") : "";
    dom.categoryFormTitle.innerHTML = `<i class="fas fa-edit"></i> Edit Category`;
    dom.categorySubmit.innerText = "Update Category";
    dom.categoryCancelEdit.style.display = "inline-block";
    dom.categoryForm.scrollIntoView({ behavior: "smooth" });
    dom.categoryNameInput.focus();
}

function cancelEditCategory() {
    state.editingCategoryId = null;
    dom.categoryForm.reset();
    dom.categoryFormTitle.innerHTML = `<i class="fas fa-plus-circle"></i> Create New Category`;
    dom.categorySubmit.innerText = "Create Category";
    dom.categoryCancelEdit.style.display = "none";
}

async function deleteCategory(id) {
    const cat = state.categories.find((c) => String(c._id) === String(id));
    if (!cat) return;
    if (!window.confirm(`Delete category "${cat.name}" and its subcategories?`)) return;

    const prev = [...state.categories];
    state.categories = state.categories.filter((c) => String(c._id) !== String(id));
    syncCache(CATEGORIES_CACHE_KEY, state.categories);
    renderCategoryTable(state.categories);
    populateCategoryDropdowns();
    if (state.editingCategoryId === id) cancelEditCategory();

    try {
        const response = await fetch(`${API_BASE_URL}/categories/${id}`, {
            method: "DELETE",
            headers: getAuthHeaders()
        });
        if (handleUnauthorized(response)) return;
        const data = await parseJsonSafe(response);
        if (!response.ok) throw new Error(data?.message || "Failed to delete category");
        showToast("Category deleted!");
    } catch (error) {
        state.categories = prev;
        syncCache(CATEGORIES_CACHE_KEY, state.categories);
        renderCategoryTable(state.categories);
        populateCategoryDropdowns();
        showToast(error.message || "Failed to delete category.", "error");
    }
}

async function deleteSubCategory(categoryId, subName) {
    if (!window.confirm(`Remove subcategory "${subName}"?`)) return;
    try {
        const response = await fetch(`${API_BASE_URL}/categories/${categoryId}/subcategories`, {
            method: "DELETE",
            headers: getAuthHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify({ name: subName })
        });
        if (handleUnauthorized(response)) return;
        const updated = await parseJsonSafe(response);
        if (!response.ok || !updated) throw new Error(updated?.message || "Failed to remove subcategory");

        const idx = state.categories.findIndex((c) => String(c._id) === String(categoryId));
        if (idx !== -1) state.categories[idx] = updated;
        syncCache(CATEGORIES_CACHE_KEY, state.categories);
        renderCategoryTable(state.categories);
        populateCategoryDropdowns();
        showToast("Subcategory removed!");
    } catch (error) {
        showToast(error.message || "Failed to remove subcategory.", "error");
    }
}

function openSubModal(context) {
    state.subModalContext = context;
    if (context.mode === "add") {
        dom.subModalTitle.innerHTML = `<i class="fas fa-plus-circle"></i> Add Sub Category to ${escapeHtml(context.categoryName)}`;
        dom.subModalLabel.innerText = "New Sub Category Name";
        dom.subModalInput.value = "";
        dom.subModalSave.innerText = "Add";
    } else {
        dom.subModalTitle.innerHTML = `<i class="fas fa-edit"></i> Rename Sub Category`;
        dom.subModalLabel.innerText = "Sub Category Name";
        dom.subModalInput.value = context.oldName || "";
        dom.subModalSave.innerText = "Save";
    }
    dom.subModal.classList.add("open");
    setTimeout(() => dom.subModalInput.focus(), 50);
}

function closeSubModal() {
    state.subModalContext = null;
    dom.subModal.classList.remove("open");
    dom.subModalInput.value = "";
}

async function saveSubModal() {
    const ctx = state.subModalContext;
    if (!ctx) return;

    const value = dom.subModalInput.value.trim();
    if (!value) {
        showToast("Please enter a subcategory name.", "error");
        return;
    }

    const isAdd = ctx.mode === "add";
    setBusy(dom.subModalSave, "Saving...", isAdd ? "Add" : "Save", true);

    try {
        const response = await fetch(`${API_BASE_URL}/categories/${ctx.categoryId}/subcategories`, {
            method: isAdd ? "POST" : "PUT",
            headers: getAuthHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify(isAdd ? { name: value } : { oldName: ctx.oldName, newName: value })
        });
        if (handleUnauthorized(response)) return;

        const updated = await parseJsonSafe(response);
        if (!response.ok || !updated) throw new Error(updated?.message || "Failed to save subcategory");

        const idx = state.categories.findIndex((c) => String(c._id) === String(ctx.categoryId));
        if (idx !== -1) state.categories[idx] = updated;
        syncCache(CATEGORIES_CACHE_KEY, state.categories);
        renderCategoryTable(state.categories);
        populateCategoryDropdowns();
        if (!isAdd) fetchProjects();
        closeSubModal();
        showToast(isAdd ? "Subcategory added!" : "Subcategory renamed!");
    } catch (error) {
        showToast(error.message || "Failed to save subcategory.", "error");
    } finally {
        setBusy(dom.subModalSave, "Saving...", isAdd ? "Add" : "Save", false);
    }
}

// Inline Quick-Add Category & Subcategory inside Upload Project Form
async function handleQuickAddCategory() {
    const name = dom.quickCategoryInput.value.trim();
    if (!name) {
        showToast("Enter a category name.", "error");
        return;
    }

    setBusy(dom.quickCategorySave, "...", "Add", true);
    try {
        const response = await fetch(`${API_BASE_URL}/categories`, {
            method: "POST",
            headers: getAuthHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify({ name, subCategories: [] })
        });
        if (handleUnauthorized(response)) return;
        const created = await parseJsonSafe(response);
        if (!response.ok || !created) throw new Error(created?.message || "Failed to add category");

        state.categories.push(created);
        syncCache(CATEGORIES_CACHE_KEY, state.categories);
        renderCategoryTable(state.categories);
        populateCategoryDropdowns(created.name, "");
        dom.quickCategoryInput.value = "";
        dom.quickCategoryBox.classList.remove("open");
        showToast(`Category "${created.name}" added!`);
    } catch (error) {
        showToast(error.message || "Could not add category.", "error");
    } finally {
        setBusy(dom.quickCategorySave, "...", "Add", false);
    }
}

async function handleQuickAddSubCategory() {
    const subName = dom.quickSubInput.value.trim();
    const selectedCatName = dom.projectCategory.value;
    if (!subName) {
        showToast("Enter a subcategory name.", "error");
        return;
    }

    const cat = state.categories.find((c) => c.name === selectedCatName);
    if (!cat) {
        showToast("Please create or select a valid category first.", "error");
        return;
    }

    setBusy(dom.quickSubSave, "...", "Add", true);
    try {
        const response = await fetch(`${API_BASE_URL}/categories/${cat._id}/subcategories`, {
            method: "POST",
            headers: getAuthHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify({ name: subName })
        });
        if (handleUnauthorized(response)) return;
        const updated = await parseJsonSafe(response);
        if (!response.ok || !updated) throw new Error(updated?.message || "Failed to add subcategory");

        const idx = state.categories.findIndex((c) => String(c._id) === String(cat._id));
        if (idx !== -1) state.categories[idx] = updated;
        syncCache(CATEGORIES_CACHE_KEY, state.categories);
        renderCategoryTable(state.categories);
        populateCategoryDropdowns(updated.name, subName);
        dom.quickSubInput.value = "";
        dom.quickSubBox.classList.remove("open");
        showToast(`Subcategory "${subName}" added!`);
    } catch (error) {
        showToast(error.message || "Could not add subcategory.", "error");
    } finally {
        setBusy(dom.quickSubSave, "...", "Add", false);
    }
}

// =========================================================
// Projects Management
// =========================================================
function formatExternalUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== "string") return "";
    const trimmed = rawUrl.trim();
    if (!trimmed || trimmed === "#" || /^javascript:/i.test(trimmed)) return "";
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
    return `https://${trimmed}`;
}

function renderProjectTable(projects) {
    dom.projectCount.innerText = Array.isArray(projects) ? projects.length : 0;

    if (!Array.isArray(projects) || projects.length === 0) {
        dom.projectList.innerHTML = `<tr><td colspan="5">No projects uploaded yet. Use the form above to add your first project.</td></tr>`;
        return;
    }

    dom.projectList.innerHTML = projects
        .map((project) => {
            const safeName = escapeHtml(project?.name || "Untitled");
            const safeCategory = escapeHtml(project?.category || "General");
            const safeSub = project?.subCategory ? escapeHtml(project.subCategory) : "";
            const safeId = escapeHtml(project?._id || "");
            const imageUrl = resolveImageUrl(project?.image);
            const imageCell = imageUrl
                ? `<img src="${escapeHtml(imageUrl)}" alt="${safeName}" style="width:56px;height:40px;object-fit:cover;border-radius:8px;border:1px solid #222;" onerror="this.closest('td').innerText='No image';">`
                : "No image";
            const formattedLive = formatExternalUrl(project?.liveLink);
            const formattedGit = formatExternalUrl(project?.githubLink);
            const liveLink = formattedLive
                ? `<a href="${escapeHtml(formattedLive)}" target="_blank" rel="noopener noreferrer">Live</a>`
                : "";
            const gitLink = formattedGit
                ? `<a href="${escapeHtml(formattedGit)}" target="_blank" rel="noopener noreferrer">Git</a>`
                : "";
            const links = [liveLink, gitLink].filter(Boolean).join(" | ") || "-";
            return `
            <tr>
                <td>${imageCell}</td>
                <td>${safeName}</td>
                <td>
                    <div>${safeCategory}</div>
                    ${safeSub ? `<span class="sub-badge-table">${safeSub}</span>` : ""}
                </td>
                <td>${links}</td>
                <td class="actions-cell">
                    <button class="btn btn-primary" data-edit-project="${safeId}" style="padding: 0.4rem 0.8rem; font-size: 0.8rem; background-color: #b057d5; border-color: #b057d5; margin-right: 5px;" title="Edit project">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn btn-danger" data-delete-project="${safeId}" style="padding: 0.4rem 0.8rem; font-size: 0.8rem;" title="Delete project">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            </tr>
        `;
        })
        .join("");
}

async function fetchProjects() {
    try {
        const response = await fetch(`${API_BASE_URL}/projects`, { cache: "no-store" });
        const data = await parseJsonSafe(response);
        if (!response.ok) throw new Error(data?.message || "Failed to load projects");
        state.projects = Array.isArray(data) ? data : [];
        syncCache(PROJECTS_CACHE_KEY, state.projects);
        renderProjectTable(state.projects);
    } catch (error) {
        if (state.projects.length === 0) {
            dom.projectList.innerHTML = `<tr><td colspan="5">${escapeHtml(error.message || "Failed to load projects.")}</td></tr>`;
        }
    }
}

async function fetchStats() {
    await Promise.all([fetchProjects(), fetchCategories(), fetchBackendHealth()]);
}

function updateProjectPreview() {
    const name = document.getElementById("project-name").value.trim() || "Project Name";
    const category = dom.projectCategory && dom.projectCategory.value ? dom.projectCategory.value : "General";
    const subCategory = dom.projectSubCategory && dom.projectSubCategory.value ? dom.projectSubCategory.value : "";
    const description = document.getElementById("project-description").value.trim() || "Project description will show here...";
    const tech = toTags(document.getElementById("project-tech").value);

    if (dom.previewProjectCategory) {
        dom.previewProjectCategory.innerText = subCategory ? `${category} • ${subCategory}` : category;
    }
    dom.previewProjectName.innerText = name;
    dom.previewProjectDesc.innerText = description;
    dom.previewProjectTech.innerHTML = (tech.length ? tech : ["WordPress", "Elementor"])
        .map((item) => `<span>${escapeHtml(item)}</span>`)
        .join("");
}

function switchPage(page) {
    state.currentPage = page;
    dom.navItems.forEach((item) => item.classList.toggle("active", item.dataset.page === page));
    dom.sections.forEach((section) => section.classList.toggle("active", section.id === `${page}-section`));

    const active = dom.navItems.find((item) => item.dataset.page === page);
    dom.pageTitle.innerText = active ? active.innerText.trim() : "Dashboard Overview";

    if (page === "projects") {
        if (state.projects.length > 0) renderProjectTable(state.projects);
        fetchProjects();
        fetchCategories();
    }
    if (page === "categories") {
        if (state.categories.length > 0) renderCategoryTable(state.categories);
        fetchCategories();
    }
    if (page === "home") fetchStats();
}

async function handleProjectSubmit(event) {
    event.preventDefault();
    event.stopPropagation();

    const name = document.getElementById("project-name").value.trim();
    const category = dom.projectCategory && dom.projectCategory.value ? dom.projectCategory.value : "General";
    const subCategory = dom.projectSubCategory ? dom.projectSubCategory.value.trim() : "";
    const description = document.getElementById("project-description").value.trim();
    const techStack = toTags(document.getElementById("project-tech").value);
    const liveLink = document.getElementById("project-live").value.trim();
    const githubLink = document.getElementById("project-github").value.trim();

    if (!name || !description) {
        showToast("Please fill project name and description.", "error");
        return;
    }

    const isEdit = !!state.editingProjectId;
    setBusy(dom.projectSubmit, isEdit ? "Updating..." : "Uploading...", isEdit ? "Update Project" : "Upload Project", true);

    try {
        if (state.imageProcessingPromise) {
            await state.imageProcessingPromise;
        }

        const payload = { name, category, subCategory, description, techStack, liveLink, githubLink };
        if (!isEdit || state.imageChanged) {
            payload.image = dom.projectImageUrl.value || "";
        }

        const url = isEdit ? `${API_BASE_URL}/projects/${state.editingProjectId}` : `${API_BASE_URL}/projects`;
        const method = isEdit ? "PUT" : "POST";

        const response = await fetch(url, {
            method,
            headers: getAuthHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify(payload)
        });

        if (handleUnauthorized(response)) return;

        const savedProject = await parseJsonSafe(response);
        if (!response.ok || !savedProject) {
            throw new Error(savedProject?.message || (isEdit ? "Failed to update project" : "Failed to create project"));
        }

        if (isEdit) {
            const idx = state.projects.findIndex((p) => String(p._id) === String(state.editingProjectId));
            if (idx !== -1) state.projects[idx] = savedProject;
            else state.projects.unshift(savedProject);
            cancelEditProject();
            showToast("Project updated!");
        } else {
            state.projects.unshift(savedProject);
            dom.projectForm.reset();
            dom.projectImageUrl.value = "";
            state.imageChanged = false;
            dom.previewProjectImg.src = DEFAULT_PROJECT_IMAGE;
            populateCategoryDropdowns();
            showToast("Project uploaded!");
        }

        syncCache(PROJECTS_CACHE_KEY, state.projects);
        renderProjectTable(state.projects);
    } catch (error) {
        if (error.message !== "Session expired") {
            showToast(error.message || (isEdit ? "Failed to update project." : "Failed to upload project."), "error");
        }
    } finally {
        const stillEditing = !!state.editingProjectId;
        setBusy(dom.projectSubmit, stillEditing ? "Updating..." : "Uploading...", stillEditing ? "Update Project" : "Upload Project", false);
    }
}

async function deleteProject(id) {
    if (!id) return;
    if (!window.confirm("Delete this project?")) return;

    const prevProjects = [...state.projects];
    state.projects = state.projects.filter((p) => String(p._id) !== String(id));
    renderProjectTable(state.projects);
    syncCache(PROJECTS_CACHE_KEY, state.projects);
    if (state.editingProjectId === id) {
        cancelEditProject();
    }

    try {
        const response = await fetch(`${API_BASE_URL}/projects/${id}`, {
            method: "DELETE",
            headers: getAuthHeaders()
        });
        if (handleUnauthorized(response)) return;

        const data = await parseJsonSafe(response);
        if (!response.ok) throw new Error(data?.message || "Failed to delete project");
        showToast("Project deleted!");
    } catch (error) {
        state.projects = prevProjects;
        renderProjectTable(state.projects);
        syncCache(PROJECTS_CACHE_KEY, state.projects);
        showToast(error.message || "Failed to delete project.", "error");
    }
}

async function startEditProject(id) {
    if (!id) return;
    try {
        let project = state.projects.find((p) => String(p._id) === String(id));
        if (!project) {
            const response = await fetch(`${API_BASE_URL}/projects/${id}`, { cache: "no-store" });
            project = await parseJsonSafe(response);
            if (!response.ok || !project) throw new Error("Failed to load project details");
        }

        state.editingProjectId = id;
        state.imageChanged = false;
        state.imageProcessingPromise = null;

        document.getElementById("project-name").value = project.name || "";
        populateCategoryDropdowns(project.category || "General", project.subCategory || "");
        document.getElementById("project-description").value = project.description || "";
        document.getElementById("project-tech").value = Array.isArray(project.techStack) ? project.techStack.join(", ") : "";
        document.getElementById("project-live").value = project.liveLink || "";
        document.getElementById("project-github").value = project.githubLink || "";
        dom.projectImageUrl.value = project.image || "";
        dom.projectImageFile.value = "";

        dom.previewProjectImg.src = project.image ? resolveImageUrl(project.image) : DEFAULT_PROJECT_IMAGE;
        updateProjectPreview();

        dom.projectFormTitle.innerHTML = `<i class="fas fa-edit"></i> Edit Project`;
        dom.projectSubmit.innerText = "Update Project";
        dom.projectCancelEdit.style.display = "inline-block";

        dom.projectForm.scrollIntoView({ behavior: "smooth" });
    } catch (error) {
        showToast(error.message || "Failed to load project for editing.", "error");
    }
}

function cancelEditProject() {
    state.editingProjectId = null;
    state.imageChanged = false;
    state.imageProcessingPromise = null;
    dom.projectForm.reset();
    dom.projectImageUrl.value = "";
    dom.previewProjectImg.src = DEFAULT_PROJECT_IMAGE;
    populateCategoryDropdowns();

    dom.projectFormTitle.innerHTML = `<i class="fas fa-upload"></i> Upload New Project`;
    dom.projectSubmit.innerText = "Upload Project";
    dom.projectCancelEdit.style.display = "none";
}

function bindEvents() {
    dom.navItems.forEach((item) => {
        item.addEventListener("click", (event) => {
            event.preventDefault();
            switchPage(item.dataset.page);
        });
    });

    ["project-name", "project-description", "project-tech"].forEach((id) => {
        document.getElementById(id).addEventListener("input", updateProjectPreview);
    });

    if (dom.projectCategory) {
        dom.projectCategory.addEventListener("change", () => {
            populateSubCategoryOptions(dom.projectCategory.value, "");
        });
    }

    if (dom.projectSubCategory) {
        dom.projectSubCategory.addEventListener("change", updateProjectPreview);
    }

    // Inline quick-add category
    if (dom.quickAddCategoryBtn) {
        dom.quickAddCategoryBtn.addEventListener("click", () => {
            dom.quickCategoryBox.classList.toggle("open");
            if (dom.quickCategoryBox.classList.contains("open")) {
                dom.quickCategoryInput.focus();
            }
        });
    }
    if (dom.quickCategoryCancel) {
        dom.quickCategoryCancel.addEventListener("click", () => {
            dom.quickCategoryInput.value = "";
            dom.quickCategoryBox.classList.remove("open");
        });
    }
    if (dom.quickCategorySave) {
        dom.quickCategorySave.addEventListener("click", handleQuickAddCategory);
    }
    if (dom.quickCategoryInput) {
        dom.quickCategoryInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                handleQuickAddCategory();
            }
        });
    }

    // Inline quick-add subcategory
    if (dom.quickAddSubBtn) {
        dom.quickAddSubBtn.addEventListener("click", () => {
            dom.quickSubBox.classList.toggle("open");
            if (dom.quickSubBox.classList.contains("open")) {
                dom.quickSubInput.focus();
            }
        });
    }
    if (dom.quickSubCancel) {
        dom.quickSubCancel.addEventListener("click", () => {
            dom.quickSubInput.value = "";
            dom.quickSubBox.classList.remove("open");
        });
    }
    if (dom.quickSubSave) {
        dom.quickSubSave.addEventListener("click", handleQuickAddSubCategory);
    }
    if (dom.quickSubInput) {
        dom.quickSubInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                handleQuickAddSubCategory();
            }
        });
    }

    // Image pre-compression
    dom.projectImageFile.addEventListener("change", () => {
        const file = dom.projectImageFile.files?.[0];
        if (!file) {
            state.imageChanged = false;
            state.imageProcessingPromise = null;
            if (!state.editingProjectId) {
                dom.projectImageUrl.value = "";
                dom.previewProjectImg.src = DEFAULT_PROJECT_IMAGE;
            }
            return;
        }

        state.imageChanged = true;
        const tempUrl = URL.createObjectURL(file);
        dom.previewProjectImg.src = tempUrl;

        state.imageProcessingPromise = compressImageFile(file)
            .then((compressedDataUrl) => {
                dom.projectImageUrl.value = compressedDataUrl;
                dom.previewProjectImg.src = compressedDataUrl;
                URL.revokeObjectURL(tempUrl);
                return compressedDataUrl;
            })
            .catch((err) => {
                URL.revokeObjectURL(tempUrl);
                showToast(err.message || "Image processing failed.", "error");
                return "";
            })
            .finally(() => {
                state.imageProcessingPromise = null;
            });
    });

    dom.projectForm.addEventListener("submit", handleProjectSubmit);

    dom.projectList.addEventListener("click", (event) => {
        const deleteButton = event.target.closest("[data-delete-project]");
        if (deleteButton) {
            deleteProject(deleteButton.dataset.deleteProject);
            return;
        }

        const editButton = event.target.closest("[data-edit-project]");
        if (editButton) {
            startEditProject(editButton.dataset.editProject);
        }
    });

    if (dom.projectCancelEdit) {
        dom.projectCancelEdit.addEventListener("click", cancelEditProject);
    }

    // Category form & table events
    if (dom.categoryForm) {
        dom.categoryForm.addEventListener("submit", handleCategorySubmit);
    }
    if (dom.categoryCancelEdit) {
        dom.categoryCancelEdit.addEventListener("click", cancelEditCategory);
    }
    if (dom.categoryList) {
        dom.categoryList.addEventListener("click", (event) => {
            const editCat = event.target.closest("[data-edit-category]");
            if (editCat) {
                startEditCategory(editCat.dataset.editCategory);
                return;
            }
            const delCat = event.target.closest("[data-delete-category]");
            if (delCat) {
                deleteCategory(delCat.dataset.deleteCategory);
                return;
            }
            const addSub = event.target.closest("[data-add-sub-cat]");
            if (addSub) {
                openSubModal({
                    mode: "add",
                    categoryId: addSub.dataset.addSubCat,
                    categoryName: addSub.dataset.addSubCatName
                });
                return;
            }
            const renameSub = event.target.closest("[data-rename-sub-cat]");
            if (renameSub) {
                openSubModal({
                    mode: "rename",
                    categoryId: renameSub.dataset.renameSubCat,
                    oldName: renameSub.dataset.renameSubName
                });
                return;
            }
            const delSub = event.target.closest("[data-delete-sub-cat]");
            if (delSub) {
                deleteSubCategory(delSub.dataset.deleteSubCat, delSub.dataset.deleteSubName);
            }
        });
    }

    // Subcategory modal events
    if (dom.subModalCancel) dom.subModalCancel.addEventListener("click", closeSubModal);
    if (dom.subModalSave) dom.subModalSave.addEventListener("click", saveSubModal);
    if (dom.subModal) {
        dom.subModal.addEventListener("click", (e) => {
            if (e.target === dom.subModal) closeSubModal();
        });
    }
    if (dom.subModalInput) {
        dom.subModalInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                saveSubModal();
            } else if (e.key === "Escape") {
                closeSubModal();
            }
        });
    }

    if (dom.logoutBtn) {
        dom.logoutBtn.addEventListener("click", forceLogout);
    }
}

async function init() {
    bindEvents();

    let user = {};
    try {
        user = JSON.parse(localStorage.getItem("adminUser") || "{}") || {};
    } catch (_) {
        user = {};
    }
    if (user.username && dom.adminName) {
        dom.adminName.innerText = user.username.charAt(0).toUpperCase() + user.username.slice(1);
    }

    // Instant render from cache before network responds
    const cachedCats = readCache(CATEGORIES_CACHE_KEY);
    if (cachedCats) {
        state.categories = cachedCats;
        renderCategoryTable(cachedCats);
        populateCategoryDropdowns();
    }

    const cachedProjects = readCache(PROJECTS_CACHE_KEY);
    if (cachedProjects) {
        state.projects = cachedProjects;
        renderProjectTable(cachedProjects);
    }

    updateProjectPreview();
    dom.previewProjectImg.src = DEFAULT_PROJECT_IMAGE;

    switchPage("home");
    verifySession();
}

window.addEventListener("DOMContentLoaded", init);
