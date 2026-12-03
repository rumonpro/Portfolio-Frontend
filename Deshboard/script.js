const IS_LOCAL = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
const BACKEND_URL = IS_LOCAL ? "http://localhost:5000" : "https://portfolio-backend-h88g.vercel.app";
const API_BASE_URL = `${BACKEND_URL}/api`;
const DEFAULT_PROJECT_IMAGE = "../Assets/1.jpg";

const state = {
    currentPage: "home",
    editingProjectId: null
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
        alert("Your admin session has expired. Please log in again.");
        forceLogout();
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
        // Keep user on page if backend is temporarily unreachable; status card will indicate offline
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

async function uploadImage(file) {
    if (!file) return "";
    const formData = new FormData();
    formData.append("image", file);

    const response = await fetch(`${API_BASE_URL}/upload`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: formData
    });

    if (handleUnauthorized(response)) {
        throw new Error("Session expired");
    }

    const data = await parseJsonSafe(response);
    if (!response.ok || !data?.imageUrl) {
        const message = data?.message || `Image upload failed (${response.status})`;
        throw new Error(message);
    }

    return data.imageUrl;
}

function renderProjectTable(projects) {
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
            const liveLink = project?.liveLink
                ? `<a href="${escapeHtml(project.liveLink)}" target="_blank" rel="noopener noreferrer">Live</a>`
                : "";
            const gitLink = project?.githubLink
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
        renderProjectTable(data || []);
        dom.projectCount.innerText = Array.isArray(data) ? data.length : 0;
    } catch (error) {
        dom.projectList.innerHTML = `<tr><td colspan="5">${escapeHtml(error.message || "Failed to load projects.")}</td></tr>`;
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

function updateLocalImagePreview(fileInput, previewImg, defaultSrc) {
    const file = fileInput.files?.[0];
    if (!file) {
        previewImg.src = defaultSrc;
        return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
        previewImg.src = event.target?.result || defaultSrc;
    };
    reader.readAsDataURL(file);
}

function switchPage(page) {
    state.currentPage = page;
    dom.navItems.forEach((item) => item.classList.toggle("active", item.dataset.page === page));
    dom.sections.forEach((section) => section.classList.toggle("active", section.id === `${page}-section`));

    const active = dom.navItems.find((item) => item.dataset.page === page);
    dom.pageTitle.innerText = active ? active.innerText.trim() : "Dashboard Overview";

    if (page === "projects") fetchProjects();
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
        alert("Please fill project name and description.");
        return;
    }

    const isEdit = !!state.editingProjectId;
    setBusy(dom.projectSubmit, isEdit ? "Updating..." : "Uploading...", isEdit ? "Update Project" : "Upload Project", true);

    try {
        let image = dom.projectImageUrl.value;
        const imageFile = dom.projectImageFile.files?.[0];
        if (imageFile) {
            image = await uploadImage(imageFile);
            dom.projectImageUrl.value = image;
        }

        const url = isEdit ? `${API_BASE_URL}/projects/${state.editingProjectId}` : `${API_BASE_URL}/projects`;
        const method = isEdit ? "PUT" : "POST";

        const response = await fetch(url, {
            method,
            headers: getAuthHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify({ name, category, description, techStack, liveLink, githubLink, image })
        });

        if (handleUnauthorized(response)) return;

        const data = await parseJsonSafe(response);
        if (!response.ok) throw new Error(data?.message || (isEdit ? "Failed to update project" : "Failed to create project"));

        if (isEdit) {
            alert("Project updated successfully.");
            cancelEditProject();
        } else {
            dom.projectForm.reset();
            dom.projectImageUrl.value = "";
            dom.previewProjectImg.src = DEFAULT_PROJECT_IMAGE;
            updateProjectPreview();
            alert("Project uploaded successfully.");
        }
        await fetchStats();
    } catch (error) {
        if (error.message !== "Session expired") {
            alert(error.message || (isEdit ? "Failed to update project." : "Failed to upload project."));
        }
    } finally {
        setBusy(dom.projectSubmit, isEdit ? "Updating..." : "Uploading...", isEdit ? "Update Project" : "Upload Project", false);
    }
}

async function deleteProject(id) {
    if (!id) return;
    if (!window.confirm("Delete this project?")) return;
    try {
        const response = await fetch(`${API_BASE_URL}/projects/${id}`, {
            method: "DELETE",
            headers: getAuthHeaders()
        });
        if (handleUnauthorized(response)) return;

        const data = await parseJsonSafe(response);
        if (!response.ok) throw new Error(data?.message || "Failed to delete project");
        await fetchStats();
        if (state.editingProjectId === id) {
            cancelEditProject();
        }
    } catch (error) {
        alert(error.message || "Failed to delete project.");
    }
}

async function startEditProject(id) {
    if (!id) return;
    try {
        const response = await fetch(`${API_BASE_URL}/projects/${id}`, { cache: "no-store" });
        const project = await parseJsonSafe(response);
        if (!response.ok || !project) throw new Error("Failed to load project details");

        state.editingProjectId = id;

        // Populate form fields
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

        // Update live preview
        if (project.image) {
            dom.previewProjectImg.src = resolveImageUrl(project.image);
        } else {
            dom.previewProjectImg.src = DEFAULT_PROJECT_IMAGE;
        }
        updateProjectPreview();

        // Update UI state
        dom.projectFormTitle.innerHTML = `<i class="fas fa-edit"></i> Edit Project`;
        dom.projectSubmit.innerText = "Update Project";
        dom.projectCancelEdit.style.display = "inline-block";

        // Scroll to form
        dom.projectForm.scrollIntoView({ behavior: "smooth" });
    } catch (error) {
        alert(error.message || "Failed to load project for editing.");
    }
}

function cancelEditProject() {
    state.editingProjectId = null;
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

    dom.projectImageFile.addEventListener("change", () => {
        dom.projectImageUrl.value = "";
        updateLocalImagePreview(dom.projectImageFile, dom.previewProjectImg, DEFAULT_PROJECT_IMAGE);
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

    updateProjectPreview();
    dom.previewProjectImg.src = DEFAULT_PROJECT_IMAGE;

    const valid = await verifySession();
    if (!valid) return;

    switchPage("home");
}

window.addEventListener("DOMContentLoaded", init);
