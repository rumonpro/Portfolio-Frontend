const IS_LOCAL = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
const BACKEND_URL = IS_LOCAL ? "http://localhost:5000" : "https://portfolio-backend-h88g.vercel.app";
const API_BASE_URL = `${BACKEND_URL}/api`;
const DEFAULT_PROJECT_IMAGE = "../Assets/1.jpg";
const PROJECTS_CACHE_KEY = "rumon_projects_cache_v1";

const state = {
    currentPage: "home",
    editingProjectId: null,
    projects: [],
    imageChanged: false,
    imageProcessingPromise: null
};

const dom = {
    navItems: Array.from(document.querySelectorAll(".nav-item[data-page]")),
    sections: Array.from(document.querySelectorAll(".content-section")),
    pageTitle: document.getElementById("page-title"),
    projectCount: document.getElementById("project-count"),
    backendStatus: document.getElementById("backend-status"),
    storageMode: document.getElementById("storage-mode"),
    projectForm: document.getElementById("project-form"),
    projectSubmit: document.getElementById("project-submit"),
    projectFormTitle: document.getElementById("project-form-title"),
    projectCancelEdit: document.getElementById("project-cancel-edit"),
    projectList: document.getElementById("project-list"),
    projectCategory: document.getElementById("project-category"),
    projectImageFile: document.getElementById("project-image-file"),
    projectImageUrl: document.getElementById("project-image-url"),
    previewProjectImg: document.getElementById("preview-project-img"),
    previewProjectCategory: document.getElementById("preview-project-category"),
    previewProjectName: document.getElementById("preview-project-name"),
    previewProjectDesc: document.getElementById("preview-project-desc"),
    previewProjectTech: document.getElementById("preview-project-tech"),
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

function syncProjectsCache(projects) {
    try {
        localStorage.setItem(PROJECTS_CACHE_KEY, JSON.stringify({
            ts: Date.now(),
            data: Array.isArray(projects) ? projects : []
        }));
    } catch (e) {
        try { localStorage.removeItem(PROJECTS_CACHE_KEY); } catch (_) {}
    }
}

function readCachedProjects() {
    try {
        const raw = localStorage.getItem(PROJECTS_CACHE_KEY);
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

// Fast client-side image compression (turns 2-5MB PNGs into ~50-90KB WebP/JPEG in ~20ms)
function compressImageFile(file, maxWidth = 1200, quality = 0.82) {
    return new Promise((resolve, reject) => {
        if (!file) return resolve("");

        // Keep small GIFs intact to preserve animation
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
            const safeId = escapeHtml(project?._id || "");
            const imageUrl = resolveImageUrl(project?.image);
            const imageCell = imageUrl
                ? `<img src="${escapeHtml(imageUrl)}" alt="${safeName}" style="width:56px;height:40px;object-fit:cover;border-radius:8px;border:1px solid #222;" onerror="this.closest('td').innerText='No image';">`
                : "No image";
            const liveLink = project?.liveLink && project.liveLink.trim() !== "#"
                ? `<a href="${escapeHtml(project.liveLink)}" target="_blank" rel="noopener noreferrer">Live</a>`
                : "";
            const gitLink = project?.githubLink && project.githubLink.trim() !== "#"
                ? `<a href="${escapeHtml(project.githubLink)}" target="_blank" rel="noopener noreferrer">Git</a>`
                : "";
            const links = [liveLink, gitLink].filter(Boolean).join(" | ") || "-";
            return `
            <tr>
                <td>${imageCell}</td>
                <td>${safeName}</td>
                <td>${safeCategory}</td>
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
        syncProjectsCache(state.projects);
        renderProjectTable(state.projects);
    } catch (error) {
        if (state.projects.length === 0) {
            dom.projectList.innerHTML = `<tr><td colspan="5">${escapeHtml(error.message || "Failed to load projects.")}</td></tr>`;
        }
    }
}

async function fetchStats() {
    await Promise.all([fetchProjects(), fetchBackendHealth()]);
}

function updateProjectPreview() {
    const name = document.getElementById("project-name").value.trim() || "Project Name";
    const category = dom.projectCategory ? dom.projectCategory.value : "General";
    const description = document.getElementById("project-description").value.trim() || "Project description will show here...";
    const tech = toTags(document.getElementById("project-tech").value);

    if (dom.previewProjectCategory) {
        dom.previewProjectCategory.innerText = category;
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
    }
    if (page === "home") fetchStats();
}

async function handleProjectSubmit(event) {
    event.preventDefault();
    event.stopPropagation();

    const name = document.getElementById("project-name").value.trim();
    const category = dom.projectCategory ? dom.projectCategory.value : "General";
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
        // If image is still finishing its ~20ms compression, await it
        if (state.imageProcessingPromise) {
            await state.imageProcessingPromise;
        }

        const payload = { name, category, description, techStack, liveLink, githubLink };
        // On edit, skip re-sending unchanged base64 image so update payload is tiny (~200 bytes) & instant!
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

        // Instant in-memory state + UI + localStorage update (zero extra roundtrip!)
        if (isEdit) {
            const idx = state.projects.findIndex((p) => String(p._id) === String(state.editingProjectId));
            if (idx !== -1) {
                state.projects[idx] = savedProject;
            } else {
                state.projects.unshift(savedProject);
            }
            cancelEditProject();
            showToast("Project updated!");
        } else {
            state.projects.unshift(savedProject);
            dom.projectForm.reset();
            dom.projectImageUrl.value = "";
            state.imageChanged = false;
            dom.previewProjectImg.src = DEFAULT_PROJECT_IMAGE;
            updateProjectPreview();
            showToast("Project uploaded!");
        }

        syncProjectsCache(state.projects);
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

    // Optimistic instant removal
    const prevProjects = [...state.projects];
    state.projects = state.projects.filter((p) => String(p._id) !== String(id));
    renderProjectTable(state.projects);
    syncProjectsCache(state.projects);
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
        // Rollback on failure
        state.projects = prevProjects;
        renderProjectTable(state.projects);
        syncProjectsCache(state.projects);
        showToast(error.message || "Failed to delete project.", "error");
    }
}

async function startEditProject(id) {
    if (!id) return;
    try {
        // Instant lookup from memory — falls back to API only if not in state
        let project = state.projects.find((p) => String(p._id) === String(id));
        if (!project) {
            const response = await fetch(`${API_BASE_URL}/projects/${id}`, { cache: "no-store" });
            project = await parseJsonSafe(response);
            if (!response.ok || !project) throw new Error("Failed to load project details");
        }

        state.editingProjectId = id;
        state.imageChanged = false;
        state.imageProcessingPromise = null;

        // Populate form fields instantly
        document.getElementById("project-name").value = project.name || "";
        if (dom.projectCategory) {
            const existingCat = project.category || "General";
            const hasOption = Array.from(dom.projectCategory.options).some((opt) => opt.value === existingCat);
            dom.projectCategory.value = hasOption ? existingCat : "General";
        }
        document.getElementById("project-description").value = project.description || "";
        document.getElementById("project-tech").value = Array.isArray(project.techStack) ? project.techStack.join(", ") : "";
        document.getElementById("project-live").value = project.liveLink || "";
        document.getElementById("project-github").value = project.githubLink || "";
        dom.projectImageUrl.value = project.image || "";
        dom.projectImageFile.value = "";

        // Update live preview
        dom.previewProjectImg.src = project.image ? resolveImageUrl(project.image) : DEFAULT_PROJECT_IMAGE;
        updateProjectPreview();

        // Update UI state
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
    updateProjectPreview();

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
        dom.projectCategory.addEventListener("change", updateProjectPreview);
    }

    // Pre-compress selected image immediately in background so Submit is instant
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
        // Immediate local preview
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

    if (dom.logoutBtn) {
        dom.logoutBtn.addEventListener("click", forceLogout);
    }
}

async function init() {
    bindEvents();

    // Set Admin Name
    const user = JSON.parse(localStorage.getItem("adminUser") || "{}");
    if (user.username && dom.adminName) {
        dom.adminName.innerText = user.username.charAt(0).toUpperCase() + user.username.slice(1);
    }

    // Render cached projects instantly before network responds
    const cached = readCachedProjects();
    if (cached) {
        state.projects = cached;
        renderProjectTable(cached);
    }

    updateProjectPreview();
    dom.previewProjectImg.src = DEFAULT_PROJECT_IMAGE;

    // Run session check & stats fetch in parallel (zero sequential waterfall!)
    switchPage("home");
    verifySession();
}

window.addEventListener("DOMContentLoaded", init);
