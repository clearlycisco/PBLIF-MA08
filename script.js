document.addEventListener("DOMContentLoaded", function () {
  let currentUser = null;
  let daftarAnggota = [];
  let daftarKategori = [];
  let daftarKegiatan = [];
  let daftarPeserta = [];

  const namaBulan = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];

  const now = new Date();
  let calYear = now.getFullYear();
  let calMonth = now.getMonth();

  function isPengurusRole() {
    if (!currentUser) return false;
    return currentUser.role === "admin" || currentUser.role === "pengurus" || currentUser.is_pengurus === true;
  }

  function escapeHtml(text) {
    if (text === null || text === undefined) return "";
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function formatTanggal(tgl) {
    if (!tgl) return "-";
    const bulanSingkat = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    const bagian = String(tgl).split("-");
    if (bagian.length !== 3) return tgl;
    return `${parseInt(bagian[2], 10)} ${bulanSingkat[parseInt(bagian[1], 10) - 1] || bagian[1]} ${bagian[0]}`;
  }

  function getStatusStyle(status) {
    if (status === "Direncanakan") return "background:#E6F0F2; color:#265159;";
    if (status === "Berlangsung") return "background:#FBF0DC; color:#7D4F0F;";
    if (status === "Selesai") return "background:#E6F3EB; color:#1E5635;";
    if (status === "Batal") return "background:#F8E6E3; color:#9A3225;";
    return "background:#FAF7F2; color:#544B43;";
  }

  function getAttendanceStyle(status) {
    if (status === "Hadir") return "background:#E6F3EB; color:#1E5635;";
    if (status === "Tidak Hadir") return "background:#F8E6E3; color:#9A3225;";
    return "background:#E6F0F2; color:#265159;";
  }

  function getChipColor(status) {
    if (status === "Direncanakan") return "#3E727D";
    if (status === "Berlangsung") return "#C28229";
    if (status === "Batal") return "#B85A43";
    return "#2F7A4D";
  }

  function showToast(message, type = "success") {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add("is-hiding");
      setTimeout(() => toast.remove(), 260);
    }, 2400);
  }

  function updateTopbarUser(user) {
    const displayName = (user && user.nama) ? user.nama : "Admin";
    const topbarUser = document.getElementById("topbar-user-name");
    const topbarAvatar = document.getElementById("topbar-user-avatar");
    const topbarRole = document.getElementById("topbar-user-role");

    if (topbarUser) topbarUser.textContent = displayName;
    if (topbarAvatar) {
      const parts = String(displayName).trim().split(/\s+/).filter(Boolean);
      const initials = parts.length >= 2
        ? (parts[0][0] + parts[1][0]).toUpperCase()
        : (parts[0] ? parts[0].slice(0, 1).toUpperCase() : "A");
      topbarAvatar.textContent = initials;
    }
    if (topbarRole) {
      if (user && user.role === "admin") topbarRole.textContent = "Admin";
      else if (user && user.role === "pengurus") topbarRole.textContent = "Pengurus";
      else topbarRole.textContent = "Anggota";
    }
  }

  function applyRoleUI() {
    const pengurus = isPengurusRole();
    document.body.classList.toggle("role-pengurus", pengurus);
    document.body.classList.toggle("role-anggota", !pengurus);

    const kegSub = document.getElementById("kegiatan-subtitle");
    const pesSub = document.getElementById("peserta-subtitle");
    const btnPes = document.getElementById("btn-tambah-peserta");
    const modalTitle = document.getElementById("peserta-modal-title");
    const modalDesc = document.getElementById("peserta-modal-desc");
    const btnSubmitPes = document.getElementById("btn-submit-peserta");

    if (pengurus) {
      if (kegSub) kegSub.textContent = "Kelola jadwal, kategori, PIC, dan status kegiatan.";
      if (pesSub) pesSub.textContent = "Kelola pendaftaran mahasiswa dan centang status kehadiran peserta.";
      if (btnPes) btnPes.textContent = "+ Daftarkan Peserta";
      if (modalTitle) modalTitle.textContent = "Pendaftaran Peserta Kegiatan";
      if (modalDesc) modalDesc.textContent = "Daftarkan peserta ke salah satu agenda kegiatan.";
      if (btnSubmitPes) btnSubmitPes.textContent = "Simpan Peserta";
    } else {
      if (kegSub) kegSub.textContent = "Lihat jadwal agenda organisasi dan daftarkan diri sebagai peserta.";
      if (pesSub) pesSub.textContent = "Lihat riwayat pendaftaran Anda dan status kehadiran dari pengurus.";
      if (btnPes) btnPes.textContent = "+ Daftar ke Kegiatan";
      if (modalTitle) modalTitle.textContent = "Daftar ke Agenda Kegiatan";
      if (modalDesc) modalDesc.textContent = "Pilih agenda kegiatan yang masih dibuka untuk mendaftarkan diri Anda.";
      if (btnSubmitPes) btnSubmitPes.textContent = "Daftar Sekarang";

      if (document.getElementById("nav-anggota")?.checked || document.getElementById("nav-laporan")?.checked) {
        document.getElementById("nav-dash").checked = true;
      }
    }

    configurePesertaFormForRole();
  }

  function configurePesertaFormForRole() {
    const nimInput = document.getElementById("peserta-nim");
    const namaInput = document.getElementById("peserta-nama");
    const prodiInput = document.getElementById("peserta-prodi");
    const statusSel = document.getElementById("peserta-status");

    if (!nimInput || !namaInput || !prodiInput || !statusSel) return;

    const btnSubmit = document.getElementById("btn-submit-peserta");
    const kegSel = document.getElementById("peserta-kegiatan");
    if (isPengurusRole()) {
      nimInput.readOnly = false;
      namaInput.readOnly = false;
      statusSel.disabled = false;
      if (btnSubmit) btnSubmit.disabled = false;
    } else if (currentUser) {
      nimInput.value = currentUser.nim || currentUser.username || "";
      namaInput.value = currentUser.nama || "";
      prodiInput.value = currentUser.prodi || "D3 Teknik Informatika";
      statusSel.value = "Terdaftar";
      nimInput.readOnly = true;
      namaInput.readOnly = true;
      statusSel.disabled = true;
      if (btnSubmit && kegSel) {
        const hasOpen = Boolean(kegSel.querySelector('option:not([disabled])') && kegSel.value !== "");
        btnSubmit.disabled = !hasOpen;
      }
    }
  }

  function resetAppState() {
    currentUser = null;
    daftarAnggota = [];
    daftarKategori = [];
    daftarKegiatan = [];
    daftarPeserta = [];

    document.body.classList.remove("role-pengurus", "role-anggota");

    // Tutup semua modal jika terbuka
    document.querySelectorAll(".modal-checkbox").forEach(cb => { cb.checked = false; });

    // Reset filter pencarian
    const sk = document.getElementById("search-kegiatan");
    const fs = document.getElementById("filter-status-kegiatan");
    const fpk = document.getElementById("filter-peserta-kegiatan");
    const sp = document.getElementById("search-peserta");
    if (sk) sk.value = "";
    if (fs) fs.value = "";
    ["filter-tanggal-kegiatan", "filter-periode-laporan"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    if (fpk) fpk.value = "";
    if (sp) sp.value = "";

    // Reset form peserta ke editable
    const nimInput = document.getElementById("peserta-nim");
    const namaInput = document.getElementById("peserta-nama");
    const prodiInput = document.getElementById("peserta-prodi");
    const statusSel = document.getElementById("peserta-status");
    if (nimInput) { nimInput.value = ""; nimInput.readOnly = false; }
    if (namaInput) { namaInput.value = ""; namaInput.readOnly = false; }
    if (prodiInput) prodiInput.value = "";
    if (statusSel) { statusSel.value = "Terdaftar"; statusSel.disabled = false; }

    document.getElementById("nav-login").checked = true;
  }

  function fetchJson(url, options) {
    return fetch(url, options).then(async res => {
      let data = null;
      try {
        data = await res.json();
      } catch (err) {
        throw new Error("Respons server bukan JSON yang valid.");
      }
      if (res.status === 401 && !String(url).includes("login.php")) {
        resetAppState();
        showToast("Sesi berakhir. Silakan login kembali.", "danger");
      }
      return data;
    });
  }

  // Pastikan saat modal daftar peserta dibuka, field selalu sinkron dengan role
  document.getElementById("toggle-modal-peserta")?.addEventListener("change", function () {
    if (this.checked) {
      populateKegiatanDropdowns();
      configurePesertaFormForRole();
    }
  });

  // Cegah Anggota berpindah ke tab Anggota/Laporan lewat DOM
  ["nav-anggota", "nav-laporan"].forEach(id => {
    document.getElementById(id)?.addEventListener("change", function () {
      if (this.checked && !isPengurusRole()) {
        document.getElementById("nav-dash").checked = true;
      }
    });
  });

  // ==========================================
  // 1. CEK SESI, LOGIN, & LOGOUT
  // ==========================================
  function checkSession() {
    fetchJson("login.php?action=check")
      .then(data => {
        if (data && data.status === "logged_in") {
          currentUser = data;
          updateTopbarUser(currentUser);
          applyRoleUI();
          document.getElementById("nav-dash").checked = true;
          loadAllData();
        } else {
          resetAppState();
        }
      })
      .catch(() => {
        resetAppState();
      });
  }

  const formLogin = document.getElementById("form-login");
  if (formLogin) {
    formLogin.addEventListener("submit", function (e) {
      e.preventDefault();
      const username = document.getElementById("login-username").value.trim();
      const password = document.getElementById("login-password").value.trim();

      if (!username || !password) {
        alert("Silakan isi Username dan Kata Sandi terlebih dahulu.");
        return;
      }

      const formData = new FormData();
      formData.append("action", "login");
      formData.append("username", username);
      formData.append("password", password);

      fetchJson("login.php", { method: "POST", body: formData })
        .then(data => {
          if (data && data.status === "success") {
            formLogin.reset();
            currentUser = data;
            updateTopbarUser(currentUser);
            applyRoleUI();
            document.getElementById("nav-dash").checked = true;
            loadAllData();
          } else {
            alert((data && data.message) || "Login gagal.");
          }
        })
        .catch(() => alert("Gagal terhubung ke server PHP."));
    });
  }

  const btnLogout = document.getElementById("btn-logout");
  if (btnLogout) {
    btnLogout.addEventListener("click", function () {
      const formData = new FormData();
      formData.append("action", "logout");
      fetch("login.php", { method: "POST", body: formData })
        .finally(() => {
          resetAppState();
        });
    });
  }

  // ==========================================
  // 2. MODUL ANGGOTA (Pengurus: CRUD | Anggota: Count Saja)
  // ==========================================
  function loadAnggota() {
    const statAnggota = document.getElementById("stat-total-anggota");

    if (!isPengurusRole()) {
      return fetchJson("api_anggota.php?action=count")
        .then(data => {
          if (statAnggota) statAnggota.textContent = (data && typeof data.total === "number") ? data.total : 0;
        })
        .catch(() => {
          if (statAnggota) statAnggota.textContent = "0";
        });
    }

    return fetchJson("api_anggota.php")
      .then(data => {
        daftarAnggota = Array.isArray(data) ? data : [];
        renderAnggota();
        populatePicDropdowns();
        if (statAnggota) statAnggota.textContent = daftarAnggota.length;
      })
      .catch(() => {});
  }

  function renderAnggota() {
    const tbody = document.getElementById("tbody-anggota");
    if (!tbody) return;

    if (!isPengurusRole()) {
      tbody.innerHTML = `<tr><td colspan="4" class="empty-row">Halaman ini khusus Pengurus/Admin.</td></tr>`;
      return;
    }

    if (daftarAnggota.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" class="empty-row">Belum ada data anggota.</td></tr>`;
      return;
    }

    tbody.innerHTML = daftarAnggota.map(item => `
      <tr>
        <td>${escapeHtml(item.nim)}</td>
        <td><b>${escapeHtml(item.nama_lengkap)}</b></td>
        <td><span class="badge">${escapeHtml(item.jabatan)}</span></td>
        <td>
          <button type="button" class="btn btn-warning btn-edit-anggota" data-id="${item.id_anggota}">Edit</button>
          <button type="button" class="btn btn-danger btn-hapus-anggota" data-id="${item.id_anggota}" data-nama="${escapeHtml(item.nama_lengkap)}">Hapus</button>
        </td>
      </tr>
    `).join("");
  }

  function populatePicDropdowns() {
    const selects = [
      document.getElementById("kegiatan-pic"),
      document.getElementById("edit-kegiatan-pic")
    ];
    selects.forEach(sel => {
      if (!sel) return;
      const currentVal = sel.value;
      if (daftarAnggota.length === 0) {
        sel.innerHTML = `<option value="">-- Belum ada anggota --</option>`;
        return;
      }
      sel.innerHTML = daftarAnggota.map(a =>
        `<option value="${escapeHtml(a.nama_lengkap)}">${escapeHtml(a.nama_lengkap)} (${escapeHtml(a.jabatan)})</option>`
      ).join("");
      if (currentVal && daftarAnggota.some(a => a.nama_lengkap === currentVal)) {
        sel.value = currentVal;
      }
    });
  }

  const formAnggota = document.getElementById("form-anggota");
  if (formAnggota) {
    formAnggota.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!isPengurusRole()) return;

      const formData = new FormData();
      formData.append("action", "create");
      formData.append("nim", document.getElementById("anggota-nim").value.trim());
      formData.append("nama_lengkap", document.getElementById("anggota-nama").value.trim());
      formData.append("jabatan", document.getElementById("anggota-jabatan").value);

      fetchJson("api_anggota.php", { method: "POST", body: formData })
        .then(data => {
          if (data && data.status === "success") {
            formAnggota.reset();
            document.getElementById("toggle-modal-anggota").checked = false;
            loadAnggota();
            showToast("Anggota berhasil ditambahkan!", "success");
          } else {
            alert((data && data.message) || "Gagal menambahkan anggota.");
          }
        })
        .catch(() => alert("Gagal terhubung ke server PHP."));
    });
  }

  const formEditAnggota = document.getElementById("form-edit-anggota");
  if (formEditAnggota) {
    formEditAnggota.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!isPengurusRole()) return;

      const formData = new FormData();
      formData.append("action", "update");
      formData.append("id_anggota", document.getElementById("edit-anggota-id").value);
      formData.append("nim", document.getElementById("edit-anggota-nim").value.trim());
      formData.append("nama_lengkap", document.getElementById("edit-anggota-nama").value.trim());
      formData.append("jabatan", document.getElementById("edit-anggota-jabatan").value);

      fetchJson("api_anggota.php", { method: "POST", body: formData })
        .then(data => {
          if (data && data.status === "success") {
            document.getElementById("toggle-modal-edit-anggota").checked = false;
            Promise.all([loadAnggota(), loadKegiatan()]);
            showToast("Data anggota berhasil diperbarui!", "success");
          } else {
            alert((data && data.message) || "Gagal memperbarui anggota.");
          }
        })
        .catch(() => alert("Gagal terhubung ke server PHP."));
    });
  }

  // ==========================================
  // 3. MODUL KATEGORI (Pengurus: CRUD | Anggota: Read)
  // ==========================================
  function loadKategori() {
    return fetchJson("api_kategori.php")
      .then(data => {
        daftarKategori = Array.isArray(data) ? data : [];
        renderKategori();
        populateKategoriDropdowns();
      })
      .catch(() => {});
  }

  function renderKategori() {
    const tbody = document.getElementById("tbody-kategori");
    if (!tbody) return;

    if (daftarKategori.length === 0) {
      tbody.innerHTML = `<tr><td colspan="3" class="empty-row">Belum ada kategori.</td></tr>`;
      return;
    }

    tbody.innerHTML = daftarKategori.map(item => `
      <tr>
        <td><b>${escapeHtml(item.nama_kategori)}</b></td>
        <td>${escapeHtml(item.keterangan || "-")}</td>
        <td>
          <button type="button" class="btn btn-warning btn-edit-kategori" data-id="${item.id_kategori}">Edit</button>
          <button type="button" class="btn btn-danger btn-hapus-kategori" data-id="${item.id_kategori}" data-nama="${escapeHtml(item.nama_kategori)}">Hapus</button>
        </td>
      </tr>
    `).join("");
  }

  function populateKategoriDropdowns() {
    const selects = [
      document.getElementById("kegiatan-kategori"),
      document.getElementById("edit-kegiatan-kategori")
    ];
    selects.forEach(sel => {
      if (!sel) return;
      const currentVal = sel.value;
      if (daftarKategori.length === 0) {
        sel.innerHTML = `<option value="">-- Belum ada kategori --</option>`;
        return;
      }
      sel.innerHTML = daftarKategori.map(k =>
        `<option value="${escapeHtml(k.nama_kategori)}">${escapeHtml(k.nama_kategori)}</option>`
      ).join("");
      if (currentVal && daftarKategori.some(k => k.nama_kategori === currentVal)) {
        sel.value = currentVal;
      }
    });
  }

  const formKategori = document.getElementById("form-kategori");
  if (formKategori) {
    formKategori.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!isPengurusRole()) return;

      const formData = new FormData();
      formData.append("action", "create");
      formData.append("nama_kategori", document.getElementById("kategori-nama").value.trim());
      formData.append("keterangan", document.getElementById("kategori-keterangan").value.trim());

      fetchJson("api_kategori.php", { method: "POST", body: formData })
        .then(data => {
          if (data && data.status === "success") {
            formKategori.reset();
            loadKategori();
            showToast("Kategori baru berhasil ditambahkan!", "success");
          } else {
            alert((data && data.message) || "Gagal menambahkan kategori.");
          }
        })
        .catch(() => alert("Gagal terhubung ke server PHP."));
    });
  }

  const formEditKategori = document.getElementById("form-edit-kategori");
  if (formEditKategori) {
    formEditKategori.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!isPengurusRole()) return;

      const formData = new FormData();
      formData.append("action", "update");
      formData.append("id_kategori", document.getElementById("edit-kategori-id").value);
      formData.append("nama_kategori", document.getElementById("edit-kategori-nama").value.trim());
      formData.append("keterangan", document.getElementById("edit-kategori-keterangan").value.trim());

      fetchJson("api_kategori.php", { method: "POST", body: formData })
        .then(data => {
          if (data && data.status === "success") {
            document.getElementById("toggle-modal-edit-kategori").checked = false;
            Promise.all([loadKategori(), loadKegiatan()]);
            showToast("Kategori berhasil diperbarui!", "success");
          } else {
            alert((data && data.message) || "Gagal memperbarui kategori.");
          }
        })
        .catch(() => alert("Gagal terhubung ke server PHP."));
    });
  }

  // ==========================================
  // 4. MODUL KEGIATAN (Pengurus: CRUD | Anggota: View & Daftar Diri)
  // ==========================================
  function loadKegiatan() {
    return fetchJson("api_kegiatan.php")
      .then(data => {
        daftarKegiatan = Array.isArray(data) ? data : [];
        renderKegiatan();
        renderDashboardKegiatan();
        renderCalendar();
        populateKegiatanDropdowns();
        if (isPengurusRole()) {
          renderLaporan();
        }

        const statKegiatan = document.getElementById("stat-total-kegiatan");
        if (statKegiatan) statKegiatan.textContent = daftarKegiatan.length;

        if (!isPengurusRole()) {
          const statPeserta = document.getElementById("stat-total-peserta");
          if (statPeserta) {
            const totalGlobalPeserta = daftarKegiatan.reduce((sum, k) => sum + parseInt(k.total_peserta || 0, 10), 0);
            statPeserta.textContent = totalGlobalPeserta;
          }
        }

        const currentYear = now.getFullYear();
        const currentMonthIdx = now.getMonth();
        const prefixBulanIni = `${currentYear}-${String(currentMonthIdx + 1).padStart(2, "0")}`;
        const jumlahBulanIni = daftarKegiatan.filter(k =>
          typeof k.tanggal === "string" && k.tanggal.startsWith(prefixBulanIni)
        ).length;

        const statBulanIni = document.getElementById("stat-kegiatan-bulan-ini");
        if (statBulanIni) statBulanIni.textContent = jumlahBulanIni;

        const labelBulanIni = document.getElementById("stat-bulan-ini-label");
        if (labelBulanIni) labelBulanIni.textContent = `${namaBulan[currentMonthIdx]} ${currentYear}`;
      })
      .catch(() => {});
  }

  function renderKegiatan() {
    const tbody = document.getElementById("tbody-kegiatan");
    if (!tbody) return;

    const keyword = (document.getElementById("search-kegiatan")?.value || "").toLowerCase();
    const statusFilter = document.getElementById("filter-status-kegiatan")?.value || "";
    const tanggalFilter = document.getElementById("filter-tanggal-kegiatan")?.value || "";
    const pengurus = isPengurusRole();

    const filtered = daftarKegiatan.filter(item => {
      const nama = (item.nama_kegiatan || "").toLowerCase();
      const lok = (item.lokasi || "").toLowerCase();
      const pic = (item.pic || "").toLowerCase();
      const kat = (item.kategori || "").toLowerCase();
      const matchText = nama.includes(keyword) || lok.includes(keyword) || pic.includes(keyword) || kat.includes(keyword)
        || formatTanggal(item.tanggal).toLowerCase().includes(keyword);
      const matchDate = !tanggalFilter || item.tanggal === tanggalFilter;
      const matchStatus = !statusFilter || item.status === statusFilter;
      return matchText && matchStatus && matchDate;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty-row">Tidak ada agenda kegiatan yang sesuai.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(item => {
      let aksiHtml = "";
      if (pengurus) {
        aksiHtml = `
          <button type="button" class="btn btn-warning btn-edit-kegiatan" data-id="${item.id_kegiatan}">Edit</button>
          <button type="button" class="btn btn-danger btn-hapus-kegiatan" data-id="${item.id_kegiatan}" data-nama="${escapeHtml(item.nama_kegiatan)}">Hapus</button>
        `;
      } else {
        const sudahDaftar = Number(item.sudah_daftar) === 1;
        const stHadir = item.status_kehadiran_saya || "Terdaftar";
        if (sudahDaftar) {
          const canCancel = stHadir === "Terdaftar" && item.status !== "Selesai" && item.id_peserta_saya;
          aksiHtml = `
            <div class="action-stack">
              <span class="badge" style="${getAttendanceStyle(stHadir)}">${escapeHtml(stHadir)}</span>
              ${canCancel
                ? `<button type="button" class="btn btn-danger btn-sm btn-hapus-peserta" data-id="${item.id_peserta_saya}" data-nama="${escapeHtml(item.nama_kegiatan)}">Batalkan</button>`
                : ""}
            </div>
          `;
        } else if (item.status === "Selesai" || item.status === "Batal") {
          aksiHtml = `<span class="row-subtext">Ditutup</span>`;
        } else {
          aksiHtml = `
            <button type="button" class="btn btn-primary btn-sm btn-daftar-kegiatan" data-id="${item.id_kegiatan}" data-nama="${escapeHtml(item.nama_kegiatan)}">Daftar</button>
          `;
        }
      }

      return `
        <tr>
          <td>
            <b>${escapeHtml(item.nama_kegiatan)}</b><br>
            <small class="row-subtext">Kategori: ${escapeHtml(item.kategori)} &bull; ${item.total_peserta || 0} Peserta</small>
          </td>
          <td>${formatTanggal(item.tanggal)}<br><small class="row-subtext">Pukul ${escapeHtml((item.jam || "").slice(0, 5))}</small></td>
          <td>${escapeHtml(item.lokasi)}<br><small class="row-subtext">PIC: ${escapeHtml(item.pic)}</small></td>
          <td><span class="badge" style="${getStatusStyle(item.status)}">${escapeHtml(item.status)}</span></td>
          <td>${aksiHtml}</td>
        </tr>
      `;
    }).join("");
  }

  function renderDashboardKegiatan() {
    const tbody = document.getElementById("tbody-dashboard-kegiatan");
    if (!tbody) return;

    if (daftarKegiatan.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" class="empty-row">Belum ada agenda kegiatan.</td></tr>`;
      return;
    }

    const terdekat = daftarKegiatan.slice(0, 5);
    tbody.innerHTML = terdekat.map(item => `
      <tr>
        <td><b>${escapeHtml(item.nama_kegiatan)}</b><br><small class="row-subtext">Kategori: ${escapeHtml(item.kategori)}</small></td>
        <td>${formatTanggal(item.tanggal)} - ${escapeHtml((item.jam || "").slice(0, 5))}</td>
        <td>${escapeHtml(item.lokasi)}<br><small class="row-subtext">PIC: ${escapeHtml(item.pic)}</small></td>
        <td><span class="badge" style="${getStatusStyle(item.status)}">${escapeHtml(item.status)}</span></td>
      </tr>
    `).join("");
  }

  function populateKegiatanDropdowns() {
    const filterSel = document.getElementById("filter-peserta-kegiatan");
    if (filterSel) {
      const val = filterSel.value;
      filterSel.innerHTML = `<option value="">Semua Agenda Kegiatan</option>` +
        daftarKegiatan.map(k => `<option value="${k.id_kegiatan}">${escapeHtml(k.nama_kegiatan)} (${formatTanggal(k.tanggal)})</option>`).join("");
      if (val) filterSel.value = val;
    }

    const modalTambah = document.getElementById("peserta-kegiatan");
    if (modalTambah) {
      const val = modalTambah.value;
      if (isPengurusRole()) {
        modalTambah.innerHTML = daftarKegiatan.map(k =>
          `<option value="${k.id_kegiatan}">${escapeHtml(k.nama_kegiatan)} (${formatTanggal(k.tanggal)})</option>`
        ).join("");
      } else {
        const tersedia = daftarKegiatan.filter(k => k.status !== "Selesai" && k.status !== "Batal");
        if (tersedia.length === 0) {
          modalTambah.innerHTML = `<option value="">-- Tidak ada agenda yang dibuka --</option>`;
        } else {
          modalTambah.innerHTML = tersedia.map(k => {
            const sudah = Number(k.sudah_daftar) === 1;
            return `<option value="${k.id_kegiatan}" ${sudah ? "disabled" : ""}>${escapeHtml(k.nama_kegiatan)} (${formatTanggal(k.tanggal)})${sudah ? " — Sudah terdaftar" : ""}</option>`;
          }).join("");
        }
      }
      if (val && modalTambah.querySelector(`option[value="${val}"]:not([disabled])`)) {
        modalTambah.value = val;
      } else {
        const firstEnabled = modalTambah.querySelector("option:not([disabled])");
        modalTambah.value = firstEnabled ? firstEnabled.value : "";
      }
      const btnSubmit = document.getElementById("btn-submit-peserta");
      if (btnSubmit && !isPengurusRole()) {
        btnSubmit.disabled = !modalTambah.value;
      }
    }

    const modalEdit = document.getElementById("edit-peserta-kegiatan");
    if (modalEdit) {
      const val = modalEdit.value;
      modalEdit.innerHTML = daftarKegiatan.map(k =>
        `<option value="${k.id_kegiatan}">${escapeHtml(k.nama_kegiatan)} (${formatTanggal(k.tanggal)})</option>`
      ).join("");
      if (val) modalEdit.value = val;
    }
  }

  const formKegiatan = document.getElementById("form-kegiatan");
  if (formKegiatan) {
    formKegiatan.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!isPengurusRole()) return;

      const formData = new FormData();
      formData.append("action", "create");
      formData.append("nama_kegiatan", document.getElementById("kegiatan-nama").value.trim());
      formData.append("tanggal", document.getElementById("kegiatan-tanggal").value);
      formData.append("jam", document.getElementById("kegiatan-jam").value);
      formData.append("kategori", document.getElementById("kegiatan-kategori").value);
      formData.append("pic", document.getElementById("kegiatan-pic").value);
      formData.append("lokasi", document.getElementById("kegiatan-lokasi").value.trim());
      formData.append("status", document.getElementById("kegiatan-status").value);
      formData.append("deskripsi", document.getElementById("kegiatan-deskripsi").value.trim());

      fetchJson("api_kegiatan.php", { method: "POST", body: formData })
        .then(data => {
          if (data && data.status === "success") {
            formKegiatan.reset();
            document.getElementById("toggle-modal-kegiatan").checked = false;
            loadKegiatan();
            showToast("Agenda kegiatan berhasil disimpan!", "success");
          } else {
            alert((data && data.message) || "Gagal menyimpan kegiatan.");
          }
        })
        .catch(() => alert("Gagal terhubung ke server PHP."));
    });
  }

  const formEditKegiatan = document.getElementById("form-edit-kegiatan");
  if (formEditKegiatan) {
    formEditKegiatan.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!isPengurusRole()) return;

      const formData = new FormData();
      formData.append("action", "update");
      formData.append("id_kegiatan", document.getElementById("edit-kegiatan-id").value);
      formData.append("nama_kegiatan", document.getElementById("edit-kegiatan-nama").value.trim());
      formData.append("tanggal", document.getElementById("edit-kegiatan-tanggal").value);
      formData.append("jam", document.getElementById("edit-kegiatan-jam").value);
      formData.append("kategori", document.getElementById("edit-kegiatan-kategori").value);
      formData.append("pic", document.getElementById("edit-kegiatan-pic").value);
      formData.append("lokasi", document.getElementById("edit-kegiatan-lokasi").value.trim());
      formData.append("status", document.getElementById("edit-kegiatan-status").value);
      formData.append("deskripsi", document.getElementById("edit-kegiatan-deskripsi").value.trim());

      fetchJson("api_kegiatan.php", { method: "POST", body: formData })
        .then(data => {
          if (data && data.status === "success") {
            document.getElementById("toggle-modal-edit-kegiatan").checked = false;
            Promise.all([loadKegiatan(), loadPeserta()]);
            showToast("Agenda kegiatan berhasil diperbarui!", "success");
          } else {
            alert((data && data.message) || "Gagal memperbarui kegiatan.");
          }
        })
        .catch(() => alert("Gagal terhubung ke server PHP."));
    });
  }

  document.getElementById("search-kegiatan")?.addEventListener("input", renderKegiatan);
  document.getElementById("filter-status-kegiatan")?.addEventListener("change", renderKegiatan);
  document.getElementById("filter-tanggal-kegiatan")?.addEventListener("change", renderKegiatan);
  document.getElementById("btn-reset-filter")?.addEventListener("click", function () {
    ["search-kegiatan", "filter-status-kegiatan", "filter-tanggal-kegiatan"].forEach(id => {
      document.getElementById(id).value = "";
    });
    renderKegiatan();
  });

  // ==========================================
  // 5. MODUL PESERTA & CHECKLIST KEHADIRAN
  // ==========================================
  function loadPeserta() {
    return fetchJson("api_peserta.php")
      .then(data => {
        daftarPeserta = Array.isArray(data) ? data : [];
        renderPeserta();
        if (isPengurusRole()) {
          renderLaporan();
          const statPeserta = document.getElementById("stat-total-peserta");
          if (statPeserta) statPeserta.textContent = daftarPeserta.length;
        }
      })
      .catch(() => {});
  }

  function renderPeserta() {
    const tbody = document.getElementById("tbody-peserta");
    if (!tbody) return;

    const filterKeg = document.getElementById("filter-peserta-kegiatan")?.value || "";
    const keyword = (document.getElementById("search-peserta")?.value || "").toLowerCase();
    const pengurus = isPengurusRole();

    const filtered = daftarPeserta.filter(item => {
      const matchKeg = !filterKeg || String(item.id_kegiatan) === String(filterKeg);
      const matchText =
        (item.nim || "").toLowerCase().includes(keyword) ||
        (item.nama_peserta || "").toLowerCase().includes(keyword) ||
        (item.prodi || "").toLowerCase().includes(keyword) ||
        (item.nama_kegiatan || "").toLowerCase().includes(keyword);
      return matchKeg && matchText;
    });

    if (filtered.length === 0) {
      const msg = pengurus
        ? "Belum ada data peserta untuk filter ini."
        : "Anda belum terdaftar pada agenda kegiatan mana pun.";
      tbody.innerHTML = `<tr><td colspan="6" class="empty-row">${msg}</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(item => {
      const isHadir = item.status_kehadiran === "Hadir";
      const isTidakHadir = item.status_kehadiran === "Tidak Hadir";
      const isBelumDiisi = !isHadir && !isTidakHadir;

      const kehadiranHtml = pengurus
        ? `
          <div class="attendance-checklist" data-id="${item.id_peserta}" data-nama="${escapeHtml(item.nama_peserta)}" data-current="${escapeHtml(item.status_kehadiran)}">
            <label class="attendance-option option-hadir ${isHadir ? "is-checked" : ""}">
              <input type="checkbox" class="chk-kehadiran" data-id="${item.id_peserta}" data-status="Hadir" ${isHadir ? "checked" : ""}>
              <span class="chk-box" aria-hidden="true"></span>
              <span class="chk-text">Hadir</span>
            </label>
            <label class="attendance-option option-tidak-hadir ${isTidakHadir ? "is-checked" : ""}">
              <input type="checkbox" class="chk-kehadiran" data-id="${item.id_peserta}" data-status="Tidak Hadir" ${isTidakHadir ? "checked" : ""}>
              <span class="chk-box" aria-hidden="true"></span>
              <span class="chk-text">Tidak Hadir</span>
            </label>
            ${isBelumDiisi ? `<span class="attendance-hint">Belum diisi</span>` : ""}
          </div>
        `
        : `<span class="badge" style="${getAttendanceStyle(item.status_kehadiran)}">${escapeHtml(isBelumDiisi ? "Terdaftar" : item.status_kehadiran)}</span>`;

      let aksiHtml = "";
      if (pengurus) {
        aksiHtml = `
          <button type="button" class="btn btn-warning btn-edit-peserta" data-id="${item.id_peserta}">Edit</button>
          <button type="button" class="btn btn-danger btn-hapus-peserta" data-id="${item.id_peserta}" data-nama="${escapeHtml(item.nama_peserta)}">Hapus</button>
        `;
      } else {
        const canCancel = item.status_kehadiran === "Terdaftar" && item.status_kegiatan !== "Selesai";
        aksiHtml = canCancel
          ? `<button type="button" class="btn btn-danger btn-sm btn-hapus-peserta" data-id="${item.id_peserta}" data-nama="${escapeHtml(item.nama_kegiatan)}">Batalkan</button>`
          : `<span class="row-subtext">-</span>`;
      }

      return `
        <tr>
          <td>${escapeHtml(item.nim)}</td>
          <td><b>${escapeHtml(item.nama_peserta)}</b></td>
          <td>${escapeHtml(item.prodi)}</td>
          <td>${escapeHtml(item.nama_kegiatan)}<br><small class="row-subtext">${formatTanggal(item.tanggal_kegiatan)}</small></td>
          <td>${kehadiranHtml}</td>
          <td>${aksiHtml}</td>
        </tr>
      `;
    }).join("");
  }

  // Event checklist kehadiran khusus Pengurus/Admin
  document.addEventListener("change", function (e) {
    const chk = e.target.closest(".chk-kehadiran");
    if (!chk) return;
    if (!isPengurusRole()) return;

    const wrap = chk.closest(".attendance-checklist");
    if (!wrap) return;

    const id = chk.dataset.id;
    const targetStatus = chk.dataset.status;
    const prevStatus = wrap.dataset.current || "Terdaftar";
    const nama = wrap.dataset.nama || "Peserta";
    const newStatus = chk.checked ? targetStatus : "Terdaftar";

    const checkboxes = wrap.querySelectorAll(".chk-kehadiran");
    checkboxes.forEach(c => { c.disabled = true; });
    wrap.classList.add("is-saving");

    const formData = new FormData();
    formData.append("action", "update_status");
    formData.append("id_peserta", id);
    formData.append("status_kehadiran", newStatus);

    fetchJson("api_peserta.php", { method: "POST", body: formData })
      .then(data => {
        if (data && data.status === "success") {
          const idx = daftarPeserta.findIndex(p => String(p.id_peserta) === String(id));
          if (idx !== -1) {
            daftarPeserta[idx].status_kehadiran = newStatus;
          }
          renderPeserta();
          loadKegiatan();

          if (newStatus === "Hadir") {
            showToast(`Presensi ${nama} disimpan: Hadir.`, "success");
          } else if (newStatus === "Tidak Hadir") {
            showToast(`Presensi ${nama} disimpan: Tidak Hadir.`, "danger");
          } else {
            showToast(`Presensi ${nama} dikembalikan ke Belum diisi.`, "info");
          }
        } else {
          checkboxes.forEach(c => {
            c.checked = (c.dataset.status === prevStatus);
            c.disabled = false;
          });
          wrap.classList.remove("is-saving");
          alert((data && data.message) || "Gagal memperbarui status kehadiran.");
        }
      })
      .catch(() => {
        checkboxes.forEach(c => {
          c.checked = (c.dataset.status === prevStatus);
          c.disabled = false;
        });
        wrap.classList.remove("is-saving");
        alert("Gagal terhubung ke server PHP.");
      });
  });

  const formPeserta = document.getElementById("form-peserta");
  if (formPeserta) {
    formPeserta.addEventListener("submit", function (e) {
      e.preventDefault();
      const idKegiatan = document.getElementById("peserta-kegiatan").value;
      if (!idKegiatan) {
        alert("Silakan pilih agenda kegiatan yang tersedia.");
        return;
      }

      const formData = new FormData();
      formData.append("action", "create");
      formData.append("id_kegiatan", idKegiatan);
      formData.append("prodi", document.getElementById("peserta-prodi").value.trim());

      if (isPengurusRole()) {
        formData.append("nim", document.getElementById("peserta-nim").value.trim());
        formData.append("nama_peserta", document.getElementById("peserta-nama").value.trim());
        formData.append("status_kehadiran", document.getElementById("peserta-status").value);
      } else if (currentUser) {
        formData.append("nim", currentUser.nim || currentUser.username || "");
        formData.append("nama_peserta", currentUser.nama || "");
        formData.append("status_kehadiran", "Terdaftar");
      }

      fetchJson("api_peserta.php", { method: "POST", body: formData })
        .then(data => {
          if (data && data.status === "success") {
            formPeserta.reset();
            configurePesertaFormForRole();
            document.getElementById("toggle-modal-peserta").checked = false;
            Promise.all([loadPeserta(), loadKegiatan()]);
            showToast(
              isPengurusRole() ? "Peserta berhasil didaftarkan!" : "Pendaftaran Anda berhasil disimpan!",
              "success"
            );
          } else {
            alert((data && data.message) || "Gagal menyimpan pendaftaran peserta.");
          }
        })
        .catch(() => alert("Gagal terhubung ke server PHP."));
    });
  }

  const formEditPeserta = document.getElementById("form-edit-peserta");
  if (formEditPeserta) {
    formEditPeserta.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!isPengurusRole()) return;

      const formData = new FormData();
      formData.append("action", "update");
      formData.append("id_peserta", document.getElementById("edit-peserta-id").value);
      formData.append("id_kegiatan", document.getElementById("edit-peserta-kegiatan").value);
      formData.append("nim", document.getElementById("edit-peserta-nim").value.trim());
      formData.append("nama_peserta", document.getElementById("edit-peserta-nama").value.trim());
      formData.append("prodi", document.getElementById("edit-peserta-prodi").value.trim());
      formData.append("status_kehadiran", document.getElementById("edit-peserta-status").value);

      fetchJson("api_peserta.php", { method: "POST", body: formData })
        .then(data => {
          if (data && data.status === "success") {
            document.getElementById("toggle-modal-edit-peserta").checked = false;
            Promise.all([loadPeserta(), loadKegiatan()]);
            showToast("Data peserta berhasil diperbarui!", "success");
          } else {
            alert((data && data.message) || "Gagal memperbarui data peserta.");
          }
        })
        .catch(() => alert("Gagal terhubung ke server PHP."));
    });
  }

  document.getElementById("filter-peserta-kegiatan")?.addEventListener("change", renderPeserta);
  document.getElementById("search-peserta")?.addEventListener("input", renderPeserta);

  // ==========================================
  // 6. KALENDER DASHBOARD
  // ==========================================
  function renderCalendar() {
    const grid = document.getElementById("calendar-grid");
    const title = document.getElementById("calendar-month-year");
    if (!grid || !title) return;

    title.textContent = `${namaBulan[calMonth]} ${calYear}`;

    const oldCells = grid.querySelectorAll(".calendar-day-cell");
    oldCells.forEach(cell => cell.remove());

    const firstDay = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    for (let i = 0; i < firstDay; i++) {
      const emptyCell = document.createElement("div");
      emptyCell.className = "calendar-day-cell empty";
      grid.appendChild(emptyCell);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const cell = document.createElement("div");
      cell.className = "calendar-day-cell" + (dateStr === todayStr ? " today" : "");

      const eventsToday = daftarKegiatan.filter(k => k.tanggal === dateStr);
      const chipsHtml = eventsToday.map(ev =>
        `<div class="calendar-event-chip" style="background:${getChipColor(ev.status)};" title="${escapeHtml(ev.nama_kegiatan)} (${escapeHtml((ev.jam || "").slice(0, 5))})">${escapeHtml((ev.jam || "").slice(0, 5))} ${escapeHtml(ev.nama_kegiatan)}</div>`
      ).join("");

      cell.innerHTML = `<div class="date-number">${d}</div>${chipsHtml}`;
      grid.appendChild(cell);
    }
  }

  document.getElementById("btn-prev-month")?.addEventListener("click", function () {
    calMonth--;
    if (calMonth < 0) {
      calMonth = 11;
      calYear--;
    }
    renderCalendar();
  });

  document.getElementById("btn-next-month")?.addEventListener("click", function () {
    calMonth++;
    if (calMonth > 11) {
      calMonth = 0;
      calYear++;
    }
    renderCalendar();
  });

  // ==========================================
  // 7. LAPORAN & DIAGRAM BATANG (Pengurus/Admin)
  // ==========================================
  function renderBarChart(containerId, items) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const maxVal = Math.max(...items.map(i => i.value), 1);
    container.innerHTML = items.map(item => {
      const heightPx = Math.round((item.value / maxVal) * 130);
      return `
        <div class="chart-bar-group">
          <span class="bar-value">${item.value}</span>
          <div class="chart-bar" style="height:${heightPx}px; background:${item.color};"></div>
          <span class="bar-label">${escapeHtml(item.label)}</span>
        </div>
      `;
    }).join("");
  }

  function labelPeriode(bulan) {
    const [th, bl] = bulan.split("-");
    return `${namaBulan[parseInt(bl, 10) - 1]} ${th}`;
  }

  document.getElementById("filter-periode-laporan")?.addEventListener("change", renderLaporan);

  function renderLaporan() {
    if (!isPengurusRole()) return;

    // Rekap per periode (bulan) - FR-07
    const selPeriode = document.getElementById("filter-periode-laporan");
    let periode = "";
    if (selPeriode) {
      periode = selPeriode.value;
      const daftarBulan = [...new Set(daftarKegiatan.map(k => String(k.tanggal).slice(0, 7)))].sort();
      selPeriode.innerHTML = `<option value="">Semua Periode</option>` +
        daftarBulan.map(b => `<option value="${b}">${labelPeriode(b)}</option>`).join("");
      if (!daftarBulan.includes(periode)) periode = "";
      selPeriode.value = periode;
    }
    const kegiatanPeriode = daftarKegiatan.filter(k => !periode || String(k.tanggal).startsWith(periode));
    const idPeriode = new Set(kegiatanPeriode.map(k => String(k.id_kegiatan)));
    const pesertaPeriode = daftarPeserta.filter(p => idPeriode.has(String(p.id_kegiatan)));

    document.getElementById("rekap-kegiatan").textContent = kegiatanPeriode.length;
    document.getElementById("rekap-peserta").textContent = pesertaPeriode.length;
    document.getElementById("rekap-hadir").textContent = pesertaPeriode.filter(p => p.status_kehadiran === "Hadir").length;
    document.getElementById("laporan-subtitle").textContent =
      `Statistik pelaksanaan agenda kegiatan dan tingkat kehadiran peserta. Periode: ${periode ? labelPeriode(periode) : "Semua Periode"}.`;

    const countDirencanakan = kegiatanPeriode.filter(k => k.status === "Direncanakan").length;
    const countBerlangsung = kegiatanPeriode.filter(k => k.status === "Berlangsung").length;
    const countSelesai = kegiatanPeriode.filter(k => k.status === "Selesai").length;
    const countBatal = kegiatanPeriode.filter(k => k.status === "Batal").length;

    renderBarChart("chart-status-kegiatan", [
      { label: "Direncanakan", value: countDirencanakan, color: "#3E727D" },
      { label: "Berlangsung", value: countBerlangsung, color: "#C28229" },
      { label: "Selesai", value: countSelesai, color: "#2F7A4D" },
      { label: "Batal", value: countBatal, color: "#B85A43" }
    ]);

    const countHadir = pesertaPeriode.filter(p => p.status_kehadiran === "Hadir").length;
    const countTerdaftar = pesertaPeriode.filter(p => p.status_kehadiran === "Terdaftar").length;
    const countTidakHadir = pesertaPeriode.filter(p => p.status_kehadiran === "Tidak Hadir").length;

    renderBarChart("chart-status-peserta", [
      { label: "Hadir", value: countHadir, color: "#2F7A4D" },
      { label: "Terdaftar", value: countTerdaftar, color: "#3E727D" },
      { label: "Tidak Hadir", value: countTidakHadir, color: "#B85A43" }
    ]);

    const tbody = document.getElementById("tbody-laporan");
    if (!tbody) return;

    if (kegiatanPeriode.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-row">Belum ada data kegiatan untuk dilaporkan.</td></tr>`;
      return;
    }

    tbody.innerHTML = kegiatanPeriode.map(k => {
      const total = parseInt(k.total_peserta || 0, 10);
      const hadir = parseInt(k.total_hadir || 0, 10);
      const persen = total > 0 ? Math.round((hadir / total) * 100) : 0;

      return `
        <tr>
          <td><b>${escapeHtml(k.nama_kegiatan)}</b><br><small class="row-subtext">${escapeHtml(k.kategori)}</small></td>
          <td>${formatTanggal(k.tanggal)}</td>
          <td>${escapeHtml(k.pic)}</td>
          <td><span class="badge" style="${getStatusStyle(k.status)}">${escapeHtml(k.status)}</span></td>
          <td>${total} orang</td>
          <td>${hadir} orang</td>
          <td><b>${persen}%</b></td>
        </tr>
      `;
    }).join("");
  }

  document.getElementById("btn-print-laporan")?.addEventListener("click", function () {
    if (!isPengurusRole()) return;
    window.print();
  });

  // ==========================================
  // 8. EVENT DELEGATION UNTUK AKSI TABEL
  // ==========================================
  document.addEventListener("click", function (e) {
    // DAFTAR MANDIRI (Aktor Anggota dari tabel Agenda Kegiatan)
    const btnDaftarKeg = e.target.closest(".btn-daftar-kegiatan");
    if (btnDaftarKeg) {
      if (!currentUser || isPengurusRole()) return;
      const idKeg = btnDaftarKeg.dataset.id;
      const namaKeg = btnDaftarKeg.dataset.nama;
      if (!confirm(`Daftar sebagai peserta pada agenda "${namaKeg}"?`)) return;

      btnDaftarKeg.disabled = true;
      const formData = new FormData();
      formData.append("action", "create");
      formData.append("id_kegiatan", idKeg);
      formData.append("prodi", currentUser.prodi || "D3 Teknik Informatika");

      fetchJson("api_peserta.php", { method: "POST", body: formData })
        .then(data => {
          if (data && data.status === "success") {
            Promise.all([loadKegiatan(), loadPeserta()]);
            showToast(`Berhasil mendaftar ke "${namaKeg}".`, "success");
          } else {
            btnDaftarKeg.disabled = false;
            alert((data && data.message) || "Gagal mendaftar ke agenda.");
          }
        })
        .catch(() => {
          btnDaftarKeg.disabled = false;
          alert("Gagal terhubung ke server PHP.");
        });
      return;
    }

    // EDIT ANGGOTA
    const btnEditAnggota = e.target.closest(".btn-edit-anggota");
    if (btnEditAnggota) {
      if (!isPengurusRole()) return;
      const id = btnEditAnggota.dataset.id;
      const item = daftarAnggota.find(a => String(a.id_anggota) === String(id));
      if (item) {
        document.getElementById("edit-anggota-id").value = item.id_anggota;
        document.getElementById("edit-anggota-nim").value = item.nim;
        document.getElementById("edit-anggota-nama").value = item.nama_lengkap;
        document.getElementById("edit-anggota-jabatan").value = item.jabatan;
        document.getElementById("toggle-modal-edit-anggota").checked = true;
      }
      return;
    }

    // HAPUS ANGGOTA
    const btnHapusAnggota = e.target.closest(".btn-hapus-anggota");
    if (btnHapusAnggota) {
      if (!isPengurusRole()) return;
      const id = btnHapusAnggota.dataset.id;
      const nama = btnHapusAnggota.dataset.nama;
      if (confirm(`Yakin ingin menghapus anggota "${nama}"?`)) {
        const formData = new FormData();
        formData.append("action", "delete");
        formData.append("id_anggota", id);
        fetchJson("api_anggota.php", { method: "POST", body: formData })
          .then(data => {
            if (data && data.status === "success") {
              loadAnggota();
              showToast(`Anggota "${nama}" dihapus.`, "info");
            } else {
              alert((data && data.message) || "Gagal menghapus anggota.");
            }
          })
          .catch(() => alert("Gagal terhubung ke server PHP."));
      }
      return;
    }

    // EDIT KATEGORI
    const btnEditKategori = e.target.closest(".btn-edit-kategori");
    if (btnEditKategori) {
      if (!isPengurusRole()) return;
      const id = btnEditKategori.dataset.id;
      const item = daftarKategori.find(k => String(k.id_kategori) === String(id));
      if (item) {
        document.getElementById("edit-kategori-id").value = item.id_kategori;
        document.getElementById("edit-kategori-nama").value = item.nama_kategori;
        document.getElementById("edit-kategori-keterangan").value = item.keterangan || "";
        document.getElementById("toggle-modal-edit-kategori").checked = true;
      }
      return;
    }

    // HAPUS KATEGORI
    const btnHapusKategori = e.target.closest(".btn-hapus-kategori");
    if (btnHapusKategori) {
      if (!isPengurusRole()) return;
      const id = btnHapusKategori.dataset.id;
      const nama = btnHapusKategori.dataset.nama;
      if (confirm(`Yakin ingin menghapus kategori "${nama}"?`)) {
        const formData = new FormData();
        formData.append("action", "delete");
        formData.append("id_kategori", id);
        fetchJson("api_kategori.php", { method: "POST", body: formData })
          .then(data => {
            if (data && data.status === "success") {
              loadKategori();
              showToast(`Kategori "${nama}" dihapus.`, "info");
            } else {
              alert((data && data.message) || "Gagal menghapus kategori.");
            }
          })
          .catch(() => alert("Gagal terhubung ke server PHP."));
      }
      return;
    }

    // EDIT KEGIATAN
    const btnEditKegiatan = e.target.closest(".btn-edit-kegiatan");
    if (btnEditKegiatan) {
      if (!isPengurusRole()) return;
      const id = btnEditKegiatan.dataset.id;
      const item = daftarKegiatan.find(k => String(k.id_kegiatan) === String(id));
      if (item) {
        document.getElementById("edit-kegiatan-id").value = item.id_kegiatan;
        document.getElementById("edit-kegiatan-nama").value = item.nama_kegiatan;
        document.getElementById("edit-kegiatan-tanggal").value = item.tanggal;
        document.getElementById("edit-kegiatan-jam").value = (item.jam || "").slice(0, 5);
        const katSel = document.getElementById("edit-kegiatan-kategori");
        if (katSel) {
          if (item.kategori && !Array.from(katSel.options).some(o => o.value === item.kategori)) {
            katSel.insertAdjacentHTML("beforeend", `<option value="${escapeHtml(item.kategori)}">${escapeHtml(item.kategori)}</option>`);
          }
          katSel.value = item.kategori;
        }
        const picSel = document.getElementById("edit-kegiatan-pic");
        if (picSel) {
          if (item.pic && !Array.from(picSel.options).some(o => o.value === item.pic)) {
            picSel.insertAdjacentHTML("beforeend", `<option value="${escapeHtml(item.pic)}">${escapeHtml(item.pic)}</option>`);
          }
          picSel.value = item.pic;
        }
        document.getElementById("edit-kegiatan-lokasi").value = item.lokasi;
        document.getElementById("edit-kegiatan-status").value = item.status;
        document.getElementById("edit-kegiatan-deskripsi").value = item.deskripsi || "";
        document.getElementById("toggle-modal-edit-kegiatan").checked = true;
      }
      return;
    }

    // HAPUS KEGIATAN
    const btnHapusKegiatan = e.target.closest(".btn-hapus-kegiatan");
    if (btnHapusKegiatan) {
      if (!isPengurusRole()) return;
      const id = btnHapusKegiatan.dataset.id;
      const nama = btnHapusKegiatan.dataset.nama;
      if (confirm(`Yakin ingin menghapus agenda "${nama}"? Seluruh data peserta pada kegiatan ini juga akan ikut terhapus.`)) {
        const formData = new FormData();
        formData.append("action", "delete");
        formData.append("id_kegiatan", id);
        fetchJson("api_kegiatan.php", { method: "POST", body: formData })
          .then(data => {
            if (data && data.status === "success") {
              Promise.all([loadKegiatan(), loadPeserta()]);
              showToast(`Agenda "${nama}" dihapus.`, "info");
            } else {
              alert((data && data.message) || "Gagal menghapus kegiatan.");
            }
          })
          .catch(() => alert("Gagal terhubung ke server PHP."));
      }
      return;
    }

    // EDIT PESERTA
    const btnEditPeserta = e.target.closest(".btn-edit-peserta");
    if (btnEditPeserta) {
      if (!isPengurusRole()) return;
      const id = btnEditPeserta.dataset.id;
      const item = daftarPeserta.find(p => String(p.id_peserta) === String(id));
      if (item) {
        document.getElementById("edit-peserta-id").value = item.id_peserta;
        document.getElementById("edit-peserta-kegiatan").value = item.id_kegiatan;
        document.getElementById("edit-peserta-nim").value = item.nim;
        document.getElementById("edit-peserta-nama").value = item.nama_peserta;
        document.getElementById("edit-peserta-prodi").value = item.prodi;
        document.getElementById("edit-peserta-status").value = item.status_kehadiran;
        document.getElementById("toggle-modal-edit-peserta").checked = true;
      }
      return;
    }

    // HAPUS / BATALKAN PESERTA
    const btnHapusPeserta = e.target.closest(".btn-hapus-peserta");
    if (btnHapusPeserta) {
      const id = btnHapusPeserta.dataset.id;
      const nama = btnHapusPeserta.dataset.nama;
      const confirmMsg = isPengurusRole()
        ? `Yakin ingin menghapus peserta "${nama}"?`
        : `Batalkan pendaftaran Anda pada agenda "${nama}"?`;
      if (confirm(confirmMsg)) {
        const formData = new FormData();
        formData.append("action", "delete");
        formData.append("id_peserta", id);
        fetchJson("api_peserta.php", { method: "POST", body: formData })
          .then(data => {
            if (data && data.status === "success") {
              Promise.all([loadPeserta(), loadKegiatan()]);
              showToast(
                isPengurusRole() ? `Peserta "${nama}" dihapus.` : "Pendaftaran berhasil dibatalkan.",
                "info"
              );
            } else {
              alert((data && data.message) || "Gagal memproses penghapusan peserta.");
            }
          })
          .catch(() => alert("Gagal terhubung ke server PHP."));
      }
    }
  });

  function loadAllData() {
    Promise.all([
      loadAnggota(),
      loadKategori(),
      loadKegiatan(),
      loadPeserta()
    ]).then(() => {
      if (isPengurusRole()) {
        renderLaporan();
      }
    });
  }

  // JALANKAN SAAT HALAMAN DIBUKA
  checkSession();
});
