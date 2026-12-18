(function () {
  const MAX_N = 26;
  const COLORS = ['#ef4444', '#f59e0b', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899'];

  let results = [];
  let playTimer = null;
  let arenaCards = [];

  // shortcut biar nggak capek nulis document.getElementById terus
  const byId = function (id) {
    return document.getElementById(id);
  };

  // ---------- Robot ----------

  // badan robot, warnanya ikut variabel CSS --robot-color
  function robotBody() {
    return '<line x1="40" y1="6" x2="40" y2="18" style="stroke:var(--robot-color)" stroke-width="3"/>' +
      '<circle cx="40" cy="6" r="5" class="robot-fill"/>' +
      '<rect x="16" y="18" width="48" height="34" rx="12" class="robot-fill"/>' +
      '<rect x="23" y="25" width="34" height="18" rx="8" fill="#fff"/>' +
      '<circle cx="33" cy="34" r="4" fill="#1d2540"/>' +
      '<circle cx="47" cy="34" r="4" fill="#1d2540"/>' +
      '<rect x="22" y="56" width="36" height="28" rx="8" class="robot-fill"/>' +
      '<rect x="31" y="64" width="18" height="8" rx="3" fill="#fff" opacity=".8"/>' +
      '<rect x="8" y="58" width="10" height="22" rx="5" class="robot-fill"/>' +
      '<rect x="62" y="58" width="10" height="22" rx="5" class="robot-fill"/>';
  }

  // Loop (it) digambar polos, Klon (rc) ditambah bayangan klon di belakangnya
  function drawRobot(algo, size) {
    const isClone = algo === 'rc';

    return '<svg class="robot" viewBox="0 0 96 96" width="' + size + '" height="' + size + '" aria-hidden="true" style="--robot-color:var(--' + algo + ')">' +
      (isClone
        ? '<g opacity=".3" transform="translate(16 6)">' + robotBody() + '</g>'
        : '<g transform="translate(8 0)">' + robotBody() + '</g>') +
      (isClone ? '<g>' + robotBody() + '</g>' : '') +
      '</svg>';
  }

  // ---------- Papan animasi ----------

  // menggambar 3 tiang + piringan, dan menyediakan apply() untuk menjalankan satu langkah
  function Board(container, diskCount, stepMs) {
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const pegX = [50, 150, 250];
    const diskHeight = Math.min(18, 115 / diskCount);
    const diskEls = [];
    const pegs = [[], [], []];

    container.innerHTML = '<svg class="board-svg" viewBox="0 0 300 170" role="img" aria-label="Papan Menara Hanoi dengan ' + diskCount + ' piringan">' +
      '<rect class="board-base" x="10" y="150" width="280" height="10" rx="5"/>' +
      pegX.map(function (x) {
        return '<rect class="peg" x="' + (x - 4) + '" y="30" width="8" height="122" rx="4"/>';
      }).join('') +
      '</svg>';

    const svg = container.firstChild;
    svg.style.setProperty('--move-duration', Math.round(stepMs * 0.85) + 'ms');

    function placeDisk(el, pegIndex, level) {
      el.style.transform = 'translate(' + pegX[pegIndex] + 'px,' + (150 - (level + 1) * diskHeight) + 'px)';
    }

    // piringan terbesar ditaruh paling bawah di tiang pertama
    for (let size = diskCount; size >= 1; size--) {
      const width = 26 + size * 64 / diskCount;
      const rect = document.createElementNS(SVG_NS, 'rect');

      rect.setAttribute('class', 'disk');
      rect.setAttribute('x', -width / 2);
      rect.setAttribute('y', 0);
      rect.setAttribute('width', width);
      rect.setAttribute('height', diskHeight - 2);
      rect.setAttribute('rx', 5);
      rect.setAttribute('fill', COLORS[(size - 1) % 8]);

      placeDisk(rect, 0, diskCount - size);
      svg.appendChild(rect);
      diskEls[size] = rect;
      pegs[0].push(size);
    }

    this.apply = function (step) {
      const disk = pegs[step[0]].pop();
      placeDisk(diskEls[disk], step[1], pegs[step[1]].length);
      pegs[step[1]].push(disk);
    };
  }

  // ---------- Daftar langkah (khusus animasi) ----------

  // versi rekursif: tiap langkah dicatat sebagai [dari, ke, kedalaman panggilan]
  function getRecursiveMoves(n) {
    const moves = [];

    (function solve(k, from, to, via, depth) {
      if (!k) return;
      solve(k - 1, from, via, to, depth + 1);
      moves.push([from, to, depth]);
      solve(k - 1, via, to, from, depth + 1);
    })(n, 0, 2, 1, 1);

    return moves;
  }

  // versi iteratif: tiap langkah dicatat sebagai [dari, ke, nomor iterasi]
  function getIterativeMoves(n) {
    const pegs = [[], [], []];
    const moves = [];
    const total = Math.pow(2, n) - 1;
    let source = 0;
    let aux = 1;
    let dest = 2;

    for (let i = n; i >= 1; i--) {
      pegs[0].push(i);
    }

    // kalau n genap, tiang bantu dan tujuan ditukar
    if (n % 2 === 0) {
      aux = 2;
      dest = 1;
    }

    function pushMove(from, to, tag) {
      pegs[to].push(pegs[from].pop());
      moves.push([from, to, tag]);
    }

    function moveBetween(a, b, tag) {
      const pegA = pegs[a];
      const pegB = pegs[b];

      if (!pegA.length) {
        pushMove(b, a, tag);
      } else if (!pegB.length) {
        pushMove(a, b, tag);
      } else if (pegA[pegA.length - 1] > pegB[pegB.length - 1]) {
        pushMove(b, a, tag);
      } else {
        pushMove(a, b, tag);
      }
    }

    for (let i = 1; i <= total; i++) {
      const remainder = i % 3;

      if (remainder === 1) {
        moveBetween(source, dest, i);
      } else if (remainder === 2) {
        moveBetween(source, aux, i);
      } else {
        moveBetween(aux, dest, i);
      }
    }

    return moves;
  }

  // ---------- Algoritma untuk benchmark (tanpa pencatatan langkah) ----------

  // state: tiga tiang berbasis Int32Array + penunjuk tinggi tiap tiang
  function createState(n) {
    const pegs = [new Int32Array(n + 1), new Int32Array(n + 1), new Int32Array(n + 1)];
    const heights = [n, 0, 0];

    for (let i = 0; i < n; i++) {
      pegs[0][i] = n - i;
    }

    return { pegs: pegs, heights: heights, moves: 0 };
  }

  // pindahkan satu piringan teratas dari tiang "from" ke tiang "to"
  function move(state, from, to) {
    state.pegs[to][state.heights[to]++] = state.pegs[from][--state.heights[from]];
    state.moves++;
  }

  function hanoiRecursive(state, k, from, to, via) {
    if (k === 0) return;
    hanoiRecursive(state, k - 1, from, via, to);
    move(state, from, to);
    hanoiRecursive(state, k - 1, via, to, from);
  }

  function runRecursive(n) {
    const state = createState(n);
    hanoiRecursive(state, n, 0, 2, 1);
    return state;
  }

  // pindahan sah antara dua tiang: yang kecil selalu pindah ke tiang yang atasnya lebih besar
  function makeLegalMove(state, a, b) {
    const heights = state.heights;
    const pegs = state.pegs;

    if (heights[a] === 0) {
      move(state, b, a);
    } else if (heights[b] === 0) {
      move(state, a, b);
    } else if (pegs[a][heights[a] - 1] > pegs[b][heights[b] - 1]) {
      move(state, b, a);
    } else {
      move(state, a, b);
    }
  }

  function runIterative(n) {
    const state = createState(n);
    const total = Math.pow(2, n) - 1;
    const source = 0;
    let aux = 1;
    let dest = 2;

    if (n % 2 === 0) {
      aux = 2;
      dest = 1;
    }

    for (let i = 1; i <= total; i++) {
      const remainder = i % 3;

      if (remainder === 1) {
        makeLegalMove(state, source, dest);
      } else if (remainder === 2) {
        makeLegalMove(state, source, aux);
      } else {
        makeLegalMove(state, aux, dest);
      }
    }

    return state;
  }

  // ---------- Pengukuran waktu ----------

  // kalau sekali jalan < 10 ms, diulang berkali-kali lalu dirata-rata biar akurat
  function measureTime(fn, n) {
    let start = performance.now();
    const state = fn(n);
    let elapsed = performance.now() - start;

    if (elapsed < 10) {
      const reps = Math.min(20000, Math.ceil(10 / Math.max(elapsed, 0.0005)));

      start = performance.now();
      for (let i = 0; i < reps; i++) {
        fn(n);
      }
      elapsed = (performance.now() - start) / reps;
    }

    return { ms: elapsed, moves: state.moves };
  }

  // atur jumlah angka di belakang koma sesuai besar waktunya
  function formatTime(x) {
    if (x < 0.01) return x.toFixed(4);
    if (x < 1) return x.toFixed(3);
    if (x < 100) return x.toFixed(2);
    return x.toFixed(1);
  }

  function getSelectedMode() {
    return document.querySelector('input[name=algorithm]:checked').value;
  }

  // ---------- Kartu pilih jagoan ----------

  // bikin tiga kartu pilihan: Loop, Klon, dan Duel
  byId('pickGrid').innerHTML = [
    ['it', 'Loop', 'Iteratif: mengulang langkah dalam satu loop', drawRobot('it', 64)],
    ['rc', 'Klon', 'Rekursif: memanggil klon dirinya sendiri', drawRobot('rc', 64)],
    ['both', 'Duel', 'Bandingkan keduanya', drawRobot('it', 44) + drawRobot('rc', 44)]
  ].map(function (option, index) {
    return '<label><input type="radio" name="algorithm" value="' + option[0] + '"' + (index === 2 ? ' checked' : '') + '>' +
      '<span class="card-option">' +
      '<span class="' + (option[0] === 'both' ? 'option-duo' : '') + '" style="display:flex;justify-content:center">' + option[3] + '</span>' +
      '<span><b>' + option[1] + '</b><small>' + option[2] + '</small></span>' +
      '</span></label>';
  }).join('');

  // ---------- Arena ----------

  // siapkan papan (belum jalan) sesuai pilihan jagoan dan level
  function setupArena() {
    clearInterval(playTimer);
    byId('playButton').disabled = false;

    const n = +byId('levelSlider').value;
    const mode = getSelectedMode();
    const algos = mode === 'both' ? ['it', 'rc'] : [mode];
    const stepMs = Math.max(60, Math.min(420, 6000 / (Math.pow(2, n) - 1)));

    byId('levelValue').textContent = n;
    byId('levelMoves').textContent = Math.pow(2, n) - 1;

    byId('arena').innerHTML = algos.map(function (algo) {
      return '<div class="arena-box"><div class="arena-header">' + drawRobot(algo, 52) +
        '<div class="speech-bubble">' + (algo === 'it' ? 'Loop' : 'Klon') + ': siap! Tekan Mainkan.</div></div>' +
        '<div class="board-wrap"></div></div>';
    }).join('');

    arenaCards = [].map.call(byId('arena').children, function (el, index) {
      const algo = algos[index];

      return {
        el: el,
        bubble: el.querySelector('.speech-bubble'),
        algo: algo,
        board: new Board(el.querySelector('.board-wrap'), n, stepMs),
        moves: algo === 'it' ? getIterativeMoves(n) : getRecursiveMoves(n)
      };
    });

    return stepMs;
  }

  // jalankan animasi langkah demi langkah
  function playArena() {
    const stepMs = setupArena();
    const n = +byId('levelSlider').value;
    const total = Math.pow(2, n) - 1;
    let k = 0;

    byId('playButton').disabled = true;
    arenaCards.forEach(function (card) {
      card.el.classList.add('busy');
    });

    playTimer = setInterval(function () {
      // semua langkah sudah selesai
      if (k >= total) {
        clearInterval(playTimer);
        byId('playButton').disabled = false;
        arenaCards.forEach(function (card) {
          card.el.classList.remove('busy');
          card.bubble.textContent = (card.algo === 'it' ? 'Loop' : 'Klon') + ': selesai! ' + total + ' langkah.';
        });
        return;
      }

      arenaCards.forEach(function (card) {
        const step = card.moves[k];

        card.board.apply(step);
        card.bubble.textContent = card.algo === 'it'
          ? 'Loop: iterasi ' + step[2] + ' dari ' + total
          : 'Klon: kedalaman panggilan ' + step[2] + ', langkah ' + (k + 1) + ' dari ' + total;
      });

      k++;
    }, stepMs);
  }

  // papan kecil di hero yang main sendiri terus (3 piringan, diulang)
  (function () {
    const heroMoves = getRecursiveMoves(3);
    let heroBoard;
    let k = 0;

    function restart() {
      heroBoard = new Board(byId('heroBoard'), 3, 500);
      k = 0;
    }

    restart();
    setInterval(function () {
      if (k >= heroMoves.length) {
        restart();
        return;
      }
      heroBoard.apply(heroMoves[k++]);
    }, 700);
  })();

  // ---------- Papan skor ----------

  // baca input n: pisah koma, cek angkanya valid, buang duplikat, lalu urutkan
  function parseSizes() {
    const parts = byId('sizesInput').value.split(/[,\s]+/).filter(Boolean);
    const sizes = [];

    if (!parts.length) {
      return { error: 'Isi minimal satu ukuran n.' };
    }

    for (let i = 0; i < parts.length; i++) {
      const value = Number(parts[i]);

      if (!Number.isInteger(value) || value < 1 || value > MAX_N) {
        return { error: '"' + parts[i] + '" tidak valid. Gunakan bilangan bulat 1 sampai ' + MAX_N + '.' };
      }
      if (sizes.indexOf(value) < 0) {
        sizes.push(value);
      }
    }

    return {
      values: sizes.sort(function (a, b) {
        return a - b;
      })
    };
  }

  // isi tabel hasil, lalu gambar ulang grafiknya
  function renderResults() {
    let html = '';

    results.forEach(function (r) {
      const hasBoth = r.it != null && r.rc != null;
      const winnerClass = hasBoth ? (r.it <= r.rc ? 'text-iter' : 'text-rec') : '';

      html += '<tr>' +
        '<td>' + r.n + '</td>' +
        '<td>' + r.moves.toLocaleString('id-ID') + '</td>' +
        '<td class="text-iter">' + (r.it == null ? '-' : formatTime(r.it)) + '</td>' +
        '<td class="text-rec">' + (r.rc == null ? '-' : formatTime(r.rc)) + '</td>' +
        '<td>' + (hasBoth ? (r.rc / r.it).toFixed(2) + 'x' : '-') + '</td>' +
        '<td class="winner-cell ' + winnerClass + '">' + (hasBoth ? (r.it <= r.rc ? '★ Loop' : '★ Klon') : '-') + '</td>' +
        '</tr>';
    });

    if (html) {
      byId('resultsBody').innerHTML = html;
    }
    drawChart();
  }

  // ambil nilai variabel CSS (misalnya --it) supaya warna grafik ikut tema
  function getCssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  // ---------- Grafik ----------

  // gambar grafik garis di canvas, bisa skala linear atau log
  function drawChart() {
    const canvas = byId('chartCanvas');
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;

    canvas.width = width * dpr;
    canvas.height = height * dpr;

    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const muteColor = getCssVar('--mute');
    const lineColor = getCssVar('--line');
    const padLeft = 58;
    const padRight = 14;
    const padTop = 14;
    const padBottom = 34;
    const plotWidth = width - padLeft - padRight;
    const plotHeight = height - padTop - padBottom;

    ctx.font = '12px Nunito,sans-serif';

    if (!results.length) {
      ctx.fillStyle = muteColor;
      ctx.fillText('Kurva muncul setelah papan skor dijalankan.', padLeft, height / 2);
      return;
    }

    const useLog = byId('logScaleToggle').checked;
    const values = [];

    results.forEach(function (r) {
      if (r.it != null) values.push(r.it);
      if (r.rc != null) values.push(r.rc);
    });

    const maxValue = Math.max.apply(null, values);
    const minValue = Math.min.apply(null, values);
    const axisMin = useLog ? Math.floor(Math.log10(minValue)) : 0;
    let axisMax = useLog ? Math.ceil(Math.log10(maxValue)) : maxValue * 1.05;

    if (useLog && axisMax === axisMin) {
      axisMax = axisMin + 1;
    }

    const sizes = results.map(function (r) {
      return r.n;
    });
    const firstN = sizes[0];
    const lastN = sizes[sizes.length - 1];

    function xPos(n) {
      return padLeft + (lastN === firstN ? plotWidth / 2 : (n - firstN) / (lastN - firstN) * plotWidth);
    }

    function yPos(value) {
      const fraction = useLog
        ? (Math.log10(Math.max(value, 1e-9)) - axisMin) / (axisMax - axisMin)
        : value / axisMax;

      return padTop + plotHeight - fraction * plotHeight;
    }

    // garis bantu horizontal + angka di sumbu y
    ctx.strokeStyle = lineColor;
    ctx.fillStyle = muteColor;
    ctx.lineWidth = 1;
    ctx.textAlign = 'right';

    const gridLines = 5;

    for (let k = 0; k <= gridLines; k++) {
      const value = useLog
        ? Math.pow(10, axisMin + (axisMax - axisMin) * k / gridLines)
        : axisMax * k / gridLines;
      const y = yPos(value);

      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(width - padRight, y);
      ctx.stroke();
      ctx.fillText(useLog ? (value < 1 ? value.toPrecision(1) : Math.round(value)) : formatTime(value), padLeft - 6, y + 4);
    }

    // label sumbu x
    ctx.textAlign = 'center';
    sizes.forEach(function (n) {
      ctx.fillText(n, xPos(n), height - 14);
    });
    ctx.fillText('n (ms pada sumbu y)', width / 2, height - 1);

    // garis dan titik untuk Loop (it) dan Klon (rc)
    [['it', '--it'], ['rc', '--rc']].forEach(function (series) {
      const key = series[0];
      const points = results.filter(function (r) {
        return r[key] != null;
      });

      if (!points.length) return;

      ctx.strokeStyle = getCssVar(series[1]);
      ctx.fillStyle = getCssVar(series[1]);
      ctx.lineWidth = 3.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();

      points.forEach(function (r, index) {
        const x = xPos(r.n);
        const y = yPos(r[key]);

        if (index) {
          ctx.lineTo(x, y);
        } else {
          ctx.moveTo(x, y);
        }
      });
      ctx.stroke();

      points.forEach(function (r) {
        ctx.beginPath();
        ctx.arc(xPos(r.n), yPos(r[key]), 4.5, 0, 7);
        ctx.fill();
      });
    });
  }

  // ---------- Jalankan benchmark ----------

  // ukur tiap n satu per satu; setTimeout(0) dipakai biar tabel & progress bar sempat ter-update
  function runBenchmark() {
    const parsed = parseSizes();
    const mode = getSelectedMode();
    const button = byId('runButton');
    const progress = byId('progressBar');

    if (parsed.error) {
      byId('errorMessage').textContent = parsed.error;
      return;
    }

    byId('errorMessage').textContent = '';
    results = [];
    button.disabled = true;
    progress.style.display = 'block';

    const sizes = parsed.values;
    let index = 0;

    (function nextSize() {
      if (index >= sizes.length) {
        button.disabled = false;
        progress.style.display = 'none';
        renderResults();
        return;
      }

      const n = sizes[index];
      const row = { n: n, it: null, rc: null, moves: Math.pow(2, n) - 1 };

      if (mode !== 'rc') {
        const iterative = measureTime(runIterative, n);
        row.it = iterative.ms;
        row.moves = iterative.moves;
      }
      if (mode !== 'it') {
        const recursive = measureTime(runRecursive, n);
        row.rc = recursive.ms;
        row.moves = recursive.moves;
      }

      results.push(row);
      index++;
      progress.firstElementChild.style.width = (index / sizes.length * 100) + '%';
      renderResults();
      setTimeout(nextSize, 0);
    })();
  }

  // ---------- Tombol preset & event ----------

  // tombol-tombol kecil buat ngisi input n dengan cepat
  [
    ['Default (1, 10, 20)', '1, 10, 20'],
    ['Rapat 1-15', '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15'],
    ['Sampai 24', '1, 3, 5, 8, 10, 12, 14, 16, 18, 20, 22, 24'],
    ['Sampai 26', '4, 8, 12, 16, 20, 22, 24, 25, 26']
  ].forEach(function (preset) {
    const button = document.createElement('button');

    button.type = 'button';
    button.textContent = preset[0];
    button.onclick = function () {
      byId('sizesInput').value = preset[1];
    };
    byId('presetChips').appendChild(button);
  });

  byId('runButton').onclick = runBenchmark;
  byId('playButton').onclick = playArena;
  byId('levelSlider').oninput = setupArena;
  byId('logScaleToggle').onchange = drawChart;

  document.querySelectorAll('input[name=algorithm]').forEach(function (radio) {
    radio.onchange = setupArena;
  });

  window.addEventListener('resize', drawChart);

  // tampilan awal
  setupArena();
  drawChart();
})();