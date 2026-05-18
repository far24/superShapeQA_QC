let ctxL, ctxR, ctx3D, tableBody, designGeometry = {};

window.addEventListener('DOMContentLoaded', () => {
    ctxL = document.getElementById('canvasLeft')?.getContext('2d');
    ctxR = document.getElementById('canvasRight')?.getContext('2d');
    ctx3D = document.getElementById('canvas3D')?.getContext('2d');
    tableBody = document.getElementById('tableBody');

    const inputs = [
        'stMasterBegin', 'stMasterRABBack', 'stMasterRABAhead', 'stMasterEnd',
        'slopeLeftBegin', 'slopeLeftRABBack', 'slopeLeftRABAhead', 'slopeLeftEndUser', 'userGradLeft',
        'slopeRightBegin', 'slopeRightRABBack', 'slopeRightRABAhead', 'slopeRightEndUser', 'userGradRight',
        'laneWidth', 'laneCount'
    ];
    inputs.forEach(id => document.getElementById(id)?.addEventListener('input', recalculateAashtoDesign));
    document.getElementById('stationSlider')?.addEventListener('input', drawSuperelevation);

    recalculateAashtoDesign();
});

function parseStation(str) {
    if (!str) return 0;
    const parts = str.toString().trim().split('+');
    if (parts.length !== 2) return parseFloat(str) || 0;
    return (parseFloat(parts[0]) || 0) * 100 + (parseFloat(parts[1]) || 0);
}

function formatStation(feet) {
    const st = Math.floor(feet / 100);
    const rem = feet % 100;
    return st + '+' + (rem < 10 ? '0' : '') + (rem % 1 === 0 ? rem.toString() : rem.toFixed(2));
}

function recalculateAashtoDesign() {
    const getVal = (id, fb) => { const el = document.getElementById(id); return el ? parseFloat(el.value) || fb : fb; };

    const w = getVal('laneWidth', 12), n = getVal('laneCount', 1), bw = (n === 2) ? 0.75 : 1.0;
    const mBegin = parseStation(document.getElementById('stMasterBegin')?.value);
    const mRABBack = parseStation(document.getElementById('stMasterRABBack')?.value);
    const mRABAhead = parseStation(document.getElementById('stMasterRABAhead')?.value);
    const mEnd = parseStation(document.getElementById('stMasterEnd')?.value);

    // Left Side Calculations
    const lSlopeBeg = getVal('slopeLeftBegin', -2.0);
    const lSlopeRABBack = getVal('slopeLeftRABBack', 2.5);
    const lSlopeRABAhead = getVal('slopeLeftRABAhead', 1.5);
    const lSlopeEnd = getVal('slopeLeftEndUser', -2.0);
    const lGmax = getVal('userGradLeft', 0.70) / 100;

    const deltaELBack = Math.abs(lSlopeRABBack - lSlopeBeg) / 100;
    const lRunoffBack = ((w * n) * deltaELBack / (lGmax || 0.007)) * bw;
    const lBaseBackTarget = mRABBack - lRunoffBack;

    const deltaELAhead = Math.abs(lSlopeRABAhead - lSlopeEnd) / 100;
    const lRunoffAhead = ((w * n) * deltaELAhead / (lGmax || 0.007)) * bw;
    const lBaseAheadTarget = mRABAhead + lRunoffAhead;

    // Right Side Calculations
    const rSlopeBeg = getVal('slopeRightBegin', -2.0);
    const rSlopeRABBack = getVal('slopeRightRABBack', -2.5);
    const rSlopeRABAhead = getVal('slopeRightRABAhead', -1.8);
    const rSlopeEnd = getVal('slopeRightEndUser', -2.0);
    const rGmax = getVal('userGradRight', 0.74) / 100;

    const deltaERBack = Math.abs(rSlopeRABBack - rSlopeBeg) / 100;
    const rRunoffBack = ((w * n) * deltaERBack / (rGmax || 0.007)) * bw;
    const rBaseBackTarget = mRABBack - rRunoffBack;

    const deltaERAhead = Math.abs(rSlopeRABAhead - rSlopeEnd) / 100;
    const rRunoffAhead = ((w * n) * deltaERAhead / (rGmax || 0.007)) * bw;
    const rBaseAheadTarget = mRABAhead + rRunoffAhead;

    document.getElementById('outLenLeft').textContent = lRunoffBack.toFixed(1) + " / " + lRunoffAhead.toFixed(1) + " ft";
    document.getElementById('outEndLeft').textContent = formatStation(lBaseBackTarget) + " & " + formatStation(lBaseAheadTarget);
    document.getElementById('outLenRight').textContent = rRunoffBack.toFixed(1) + " / " + rRunoffAhead.toFixed(1) + " ft";
    document.getElementById('outEndRight').textContent = formatStation(rBaseBackTarget) + " & " + formatStation(rBaseAheadTarget);

    designGeometry = {
        mBegin, mRABBack, mRABAhead, mEnd,
        lSlopeBeg, lSlopeRABBack, lSlopeRABAhead, lSlopeEnd, lBaseBackTarget, lBaseAheadTarget,
        rSlopeBeg, rSlopeRABBack, rSlopeRABAhead, rSlopeEnd, rBaseBackTarget, rBaseAheadTarget
    };

    const slider = document.getElementById('stationSlider');
    if (slider) { slider.min = mBegin; slider.max = mEnd; }

    drawSuperelevation();
}

function processSlopeInterpolation(st, isLeft) {
    const dg = designGeometry;
    const sBeg = isLeft ? dg.lSlopeBeg : dg.rSlopeBeg;
    const sRABBack = isLeft ? dg.lSlopeRABBack : dg.rSlopeRABBack;
    const sRABAhead = isLeft ? dg.lSlopeRABAhead : dg.rSlopeRABAhead;
    const sEnd = isLeft ? dg.lSlopeEnd : dg.rSlopeEnd;
    const bBack = isLeft ? dg.lBaseBackTarget : dg.rBaseBackTarget;
    const bAhead = isLeft ? dg.lBaseAheadTarget : dg.rBaseAheadTarget;

    if (st <= dg.mBegin) return sBeg;
    if (st >= dg.mEnd) return sEnd;

    if (st >= dg.mRABBack && st <= dg.mRABAhead) {
        const pct = (st - dg.mRABBack) / ((dg.mRABAhead - dg.mRABBack) || 1);
        return sRABBack + pct * (sRABAhead - sRABBack);
    }
    if (st < dg.mRABBack) {
        if (st <= bBack) return sBeg;
        return sBeg + ((st - bBack) / (dg.mRABBack - bBack)) * (sRABBack - sBeg);
    }
    if (st > dg.mRABAhead) {
        if (st >= bAhead) return sEnd;
        return sRABAhead + ((st - dg.mRABAhead) / (bAhead - dg.mRABAhead)) * (sEnd - sRABAhead);
    }
    return sBeg;
}

function drawSuperelevation() {
    const currentInspectSt = parseFloat(document.getElementById('stationSlider')?.value) || 1000;
    document.getElementById('stationReadout').textContent = formatStation(currentInspectSt);
    const dg = designGeometry;

    const canvasW = 430, canvasH = 180, startX = 45, viewW = canvasW - 75, topCenterY = canvasH / 2, verticalScale = 8;
    const getXPixel = (s) => startX + ((s - dg.mBegin) / ((dg.mEnd - dg.mBegin) || 1)) * viewW;

    // Left Side 2D Canvas
    ctxL.clearRect(0, 0, canvasW, canvasH);
    ctxL.strokeStyle = '#334155'; ctxL.lineWidth = 1; ctxL.beginPath(); ctxL.moveTo(startX, topCenterY); ctxL.lineTo(startX + viewW, topCenterY); ctxL.stroke();
    ctxL.lineWidth = 2; ctxL.strokeStyle = '#f43f5e'; ctxL.beginPath();
    for(let s = dg.mBegin; s <= dg.mEnd; s += 2) ctxL.lineTo(getXPixel(s), topCenterY - (processSlopeInterpolation(s, true) * verticalScale));
    ctxL.stroke();

    // Right Side 2D Canvas
    ctxR.clearRect(0, 0, canvasW, canvasH);
    ctxR.strokeStyle = '#334155'; ctxR.lineWidth = 1; ctxR.beginPath(); ctxR.moveTo(startX, topCenterY); ctxR.lineTo(startX + viewW, topCenterY); ctxR.stroke();
    ctxR.lineWidth = 2; ctxR.strokeStyle = '#38bdf8'; ctxR.beginPath();
    for(let s = dg.mBegin; s <= dg.mEnd; s += 2) ctxR.lineTo(getXPixel(s), topCenterY - (processSlopeInterpolation(s, false) * verticalScale));
    ctxR.stroke();

    [dg.mBegin, dg.mRABBack, dg.mRABAhead, dg.mEnd].forEach(s => {
        [ctxL, ctxR].forEach(ctx => {
            const cx = getXPixel(s); ctx.strokeStyle = '#475569'; ctx.beginPath(); ctx.moveTo(cx, 15); ctx.lineTo(cx, canvasH - 25); ctx.stroke();
            ctx.fillStyle = '#64748b'; ctx.font = '8px monospace'; ctx.fillText(formatStation(s), cx - 14, canvasH - 12);
        });
    });
    const lInspectX = getXPixel(currentInspectSt);
    [ctxL, ctxR].forEach(ctx => { ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(lInspectX, 10); ctx.lineTo(lInspectX, canvasH - 20); ctx.stroke(); });

    // 3D Extrusion View
    ctx3D.clearRect(0, 0, 880, 250);
    const horizonY = 40, forwardSteps = 16, stepDist = 12, totalRoadwayW = 140, centerGlobalX = 880 / 2;
    ctx3D.strokeStyle = '#334155'; ctx3D.beginPath(); ctx3D.moveTo(centerGlobalX, horizonY); ctx3D.lineTo(centerGlobalX, 230); ctx3D.stroke();

    for (let i = forwardSteps; i >= 0; i--) {
        let segSt = Math.min(dg.mEnd, Math.max(dg.mBegin, currentInspectSt + (i * stepDist)));
        const scale = Math.pow(0.84, i), sliceY = horizonY + (170 * (1 - scale)), sw = totalRoadwayW * scale; 
        const opacity = 1 - (i / forwardSteps) * 0.85;

        const lEdgeY = sliceY + ((sw * (processSlopeInterpolation(segSt, true) / 100)) * -1); 
        const rEdgeY = sliceY + ((sw * (processSlopeInterpolation(segSt, false) / 100)) * -1);

        ctx3D.lineWidth = (i === 0) ? 4 : 1;
        ctx3D.strokeStyle = (i === 0) ? '#f43f5e' : `rgba(244, 63, 94, ${opacity * 0.35})`;
        ctx3D.beginPath(); ctx3D.moveTo(centerGlobalX, sliceY); ctx3D.lineTo(centerGlobalX - sw, lEdgeY); ctx3D.stroke();
        ctx3D.strokeStyle = (i === 0) ? '#38bdf8' : `rgba(56, 189, 248, ${opacity * 0.35})`;
        ctx3D.beginPath(); ctx3D.moveTo(centerGlobalX, sliceY); ctx3D.lineTo(centerGlobalX + sw, rEdgeY); ctx3D.stroke();
    }

    // Build Table Matrix
    if (!tableBody) return; tableBody.innerHTML = '';
    let stations = new Set([dg.mBegin, dg.mRABBack, dg.mRABAhead, dg.mEnd, Math.round(dg.lBaseBackTarget), Math.round(dg.lBaseAheadTarget), Math.round(dg.rBaseBackTarget), Math.round(dg.rBaseAheadTarget)]);
    for (let s = Math.ceil(dg.mBegin / 25) * 25; s <= Math.floor(dg.mEnd / 25) * 25; s += 25) stations.add(s);
    
    Array.from(stations).sort((a, b) => a - b).forEach(s => {
        if (s < dg.mBegin || s > dg.mEnd) return;
        const r = document.createElement('tr'); if (Math.abs(s - currentInspectSt) < 0.05) r.className = 'row-inspect-active';
        r.innerHTML = `<td class="text-slate-300 font-bold">${formatStation(s)}</td><td>${processSlopeInterpolation(s, true).toFixed(2)} %</td><td>${processSlopeInterpolation(s, false).toFixed(2)} %</td>`;
        tableBody.appendChild(r);
    });
}