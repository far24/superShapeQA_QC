/**
 * Case 2: Roundabout Terminus Engine - Direction-Agnostic Build
 * Handles both Increasing and Decreasing Stationing Profiles seamlessly.
 */

let ctxL, ctxR, ctx3D, tableBody;
let designGeometry = {};

window.addEventListener('DOMContentLoaded', () => {
    ctxL = document.getElementById('canvasLeft')?.getContext('2d');
    ctxR = document.getElementById('canvasRight')?.getContext('2d');
    ctx3D = document.getElementById('canvas3D')?.getContext('2d');
    tableBody = document.getElementById('tableBody');

    const inputs = [
        'stMasterBegin', 'stMasterRAB',
        'slopeLeftBegin', 'slopeLeftRAB', 'userGradLeft',
        'slopeRightBegin', 'slopeRightRAB', 'userGradRight',
        'laneWidth', 'laneCount'
    ];
    
    inputs.forEach(id => {
        document.getElementById(id)?.addEventListener('input', () => {
            recalculateAashtoDesign();
        });
    });

    document.getElementById('stationSlider')?.addEventListener('input', () => {
        drawSuperelevation();
    });

    requestAnimationFrame(() => {
        recalculateAashtoDesign();
    });
});

function parseStation(str) {
    if (str === undefined || str === null) return 0;
    let clean = str.toString().trim();
    if (!clean) return 0;

    if (clean.includes('+')) {
        const parts = clean.split('+');
        const stations = parseFloat(parts[0]) || 0;
        const plusFeet = parseFloat(parts[1]) || 0;
        return (stations * 100) + plusFeet;
    }
    
    let rawNum = parseFloat(clean);
    if (isNaN(rawNum)) return 0;

    if (rawNum > 0 && rawNum < 100) {
        return rawNum * 100;
    }
    return rawNum;
}

function formatStation(feet) {
    if (isNaN(feet) || feet === null) return "0+00";
    const st = Math.floor(feet / 100);
    const rem = Math.abs(feet % 100);
    return st + '+' + (rem < 10 ? '0' : '') + (rem % 1 === 0 ? rem.toString() : rem.toFixed(2));
}

function recalculateAashtoDesign() {
    const getVal = (id, fb) => { 
        const el = document.getElementById(id); 
        return el ? parseFloat(el.value) || fb : fb; 
    };

    const w = getVal('laneWidth', 12);
    const n = getVal('laneCount', 1);
    const bw = (n === 2) ? 0.75 : 1.0; 

    const mBegin = parseStation(document.getElementById('stMasterBegin')?.value);
    const mRAB = parseStation(document.getElementById('stMasterRAB')?.value);

    // Guardrail: Stop if stations are identical or invalid
    if (isNaN(mBegin) || isNaN(mRAB) || mBegin === mRAB) return;

    // Detect alignment direction
    const isDecreasing = mBegin > mRAB;

    // Left Profile Computation
    const lSlopeBeg = getVal('slopeLeftBegin', -2.0);
    const lSlopeRAB = getVal('slopeLeftRAB', 2.5);
    const lGmax = getVal('userGradLeft', 0.70) / 100;

    const deltaELBack = Math.abs(lSlopeRAB - lSlopeBeg) / 100;
    const lRunoffBack = ((w * n) * deltaELBack / (lGmax || 0.007)) * bw;
    
    // Directional Math adjustment for target station positioning
    const lBaseBackTarget = isDecreasing ? (mRAB + lRunoffBack) : (mRAB - lRunoffBack);

    // Right Profile Computation
    const rSlopeBeg = getVal('slopeRightBegin', -2.0);
    const rSlopeRAB = getVal('slopeRightRAB', -2.5);
    const rGmax = getVal('userGradRight', 0.74) / 100;

    const deltaERBack = Math.abs(rSlopeRAB - rSlopeBeg) / 100;
    const rRunoffBack = ((w * n) * deltaERBack / (rGmax || 0.007)) * bw;
    
    // Directional Math adjustment for target station positioning
    const rBaseBackTarget = isDecreasing ? (mRAB + rRunoffBack) : (mRAB - rRunoffBack);

    // Update UI Labels
    const outL = document.getElementById('outLenLeft');
    const outEL = document.getElementById('outEndLeft');
    const outR = document.getElementById('outLenRight');
    const outER = document.getElementById('outEndRight');

    if (outL) outL.textContent = lRunoffBack.toFixed(1) + " ft";
    if (outEL) outEL.textContent = formatStation(lBaseBackTarget) + " -> RAB Face";
    if (outR) outR.textContent = rRunoffBack.toFixed(1) + " ft";
    if (outER) outER.textContent = formatStation(rBaseBackTarget) + " -> RAB Face";

    // Set Geometry Cache Scope (including directional flag)
    designGeometry = {
        mBegin, mRAB, isDecreasing,
        lSlopeBeg, lSlopeRAB, lBaseBackTarget,
        rSlopeBeg, rSlopeRAB, rBaseBackTarget
    };

    // --- DIRECTION AGNOSTIC SLIDER COUPLING ---
    const slider = document.getElementById('stationSlider');
    if (slider) {
        let currentVal = parseFloat(slider.value);
        
        // Slider min must always be mathematically lower than max
        const absMin = Math.min(mBegin, mRAB);
        const absMax = Math.max(mBegin, mRAB);

        slider.setAttribute('min', absMin.toString()); 
        slider.setAttribute('max', absMax.toString()); 
        slider.setAttribute('step', '1');
        
        if (isNaN(currentVal) || currentVal < absMin || currentVal > absMax) {
            // Default to project begin station, whether it is high or low
            slider.value = mBegin.toString();
        } else {
            slider.value = currentVal.toString();
        }
    }

    drawSuperelevation();
}

function processSlopeInterpolation(st, isLeft) {
    const dg = designGeometry;
    if (dg.mBegin === undefined || dg.mRAB === undefined) return 0;

    const sBeg = isLeft ? dg.lSlopeBeg : dg.rSlopeBeg;
    const sRAB = isLeft ? dg.lSlopeRAB : dg.rSlopeRAB;
    const bBack = isLeft ? dg.lBaseBackTarget : dg.rBaseBackTarget;

    if (dg.isDecreasing) {
        // Decreasing logic: values fall from mBegin down to mRAB
        if (st >= dg.mBegin) return sBeg;
        if (st <= dg.mRAB) return sRAB;
        if (st >= bBack) return sBeg;
        return sBeg + ((st - bBack) / (dg.mRAB - bBack)) * (sRAB - sBeg);
    } else {
        // Increasing logic: values rise from mBegin up to mRAB
        if (st <= dg.mBegin) return sBeg;
        if (st >= dg.mRAB) return sRAB;
        if (st <= bBack) return sBeg;
        return sBeg + ((st - bBack) / (dg.mRAB - bBack)) * (sRAB - sBeg);
    }
}

function drawSuperelevation() {
    const slider = document.getElementById('stationSlider');
    const dg = designGeometry;
    if (dg.mBegin === undefined || dg.mRAB === undefined) return;

    const currentInspectSt = slider ? parseFloat(slider.value) : dg.mBegin;
    
    const readout = document.getElementById('stationReadout');
    if (readout) readout.textContent = formatStation(currentInspectSt);

    const absMin = Math.min(dg.mBegin, dg.mRAB);
    const absMax = Math.max(dg.mBegin, dg.mRAB);

    // Vector Scaling Geometry Constants
    const canvasW = 430, canvasH = 180, startX = 45, viewW = canvasW - 75;
    const topCenterY = canvasH / 2, verticalScale = 8;
    
    // Map horizontal pixel coordinates strictly from absolute math min to max
    const getXPixel = (s) => startX + ((s - absMin) / ((absMax - absMin) || 1)) * viewW;

    // Left Canvas Rendering
    if (ctxL) {
        ctxL.clearRect(0, 0, canvasW, canvasH);
        ctxL.strokeStyle = '#334155'; ctxL.lineWidth = 1; ctxL.beginPath(); 
        ctxL.moveTo(startX, topCenterY); ctxL.lineTo(startX + viewW, topCenterY); ctxL.stroke();
        
        ctxL.lineWidth = 2; ctxL.strokeStyle = '#f43f5e'; ctxL.beginPath();
        for (let s = absMin; s <= absMax; s += 2) {
            ctxL.lineTo(getXPixel(s), topCenterY - (processSlopeInterpolation(s, true) * verticalScale));
        }
        ctxL.stroke();
    }

    // Right Canvas Rendering
    if (ctxR) {
        ctxR.clearRect(0, 0, canvasW, canvasH);
        ctxR.strokeStyle = '#334155'; ctxR.lineWidth = 1; ctxR.beginPath(); 
        ctxR.moveTo(startX, topCenterY); ctxR.lineTo(startX + viewW, topCenterY); ctxR.stroke();
        
        ctxR.lineWidth = 2; ctxR.strokeStyle = '#38bdf8'; ctxR.beginPath();
        for (let s = absMin; s <= absMax; s += 2) {
            ctxR.lineTo(getXPixel(s), topCenterY - (processSlopeInterpolation(s, false) * verticalScale));
        }
        ctxR.stroke();
    }

    // Draw Static Boundary Station Markers Over Graphs
    [dg.mBegin, dg.mRAB].forEach(s => {
        [ctxL, ctxR].forEach(ctx => {
            if (!ctx) return;
            const cx = getXPixel(s); 
            ctx.strokeStyle = '#475569'; ctx.lineWidth = 1; ctx.beginPath(); 
            ctx.moveTo(cx, 15); ctx.lineTo(cx, canvasH - 25); ctx.stroke();
            ctx.fillStyle = '#64748b'; ctx.font = '8px monospace'; 
            ctx.fillText(formatStation(s), cx - 14, canvasH - 12);
        });
    });

    // Draw Synchronized Interactive Dynamic Scanner Bar
    const lInspectX = getXPixel(currentInspectSt);
    [ctxL, ctxR].forEach(ctx => { 
        if (!ctx) return;
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5; ctx.beginPath(); 
        ctx.moveTo(lInspectX, 10); ctx.lineTo(lInspectX, canvasH - 20); ctx.stroke(); 
    });

    // 3D Corridor Extrusion Assembly
    if (ctx3D) {
        ctx3D.clearRect(0, 0, 880, 250);
        const horizonY = 40, forwardSteps = 16, stepDist = 12, totalRoadwayW = 140, centerGlobalX = 880 / 2;
        
        ctx3D.strokeStyle = '#334155'; ctx3D.lineWidth = 1; ctx3D.beginPath(); 
        ctx3D.moveTo(centerGlobalX, horizonY); ctx3D.lineTo(centerGlobalX, 230); ctx3D.stroke();

        for (let i = forwardSteps; i >= 0; i--) {
            // Project forward/backward depending on station orientation
            let stepOffset = i * stepDist;
            let segSt = dg.isDecreasing ? (currentInspectSt - stepOffset) : (currentInspectSt + stepOffset);
            segSt = Math.min(absMax, Math.max(absMin, segSt));

            const scale = Math.pow(0.84, i);
            const sliceY = horizonY + (170 * (1 - scale));
            const sw = totalRoadwayW * scale; 
            const opacity = 1 - (i / forwardSteps) * 0.85;

            const lEdgeY = sliceY + ((sw * (processSlopeInterpolation(segSt, true) / 100)) * -1); 
            const rEdgeY = sliceY + ((sw * (processSlopeInterpolation(segSt, false) / 100)) * -1);

            ctx3D.lineWidth = (i === 0) ? 4 : 1;
            ctx3D.strokeStyle = (i === 0) ? '#f43f5e' : `rgba(244, 63, 94, ${opacity * 0.35})`;
            ctx3D.beginPath(); ctx3D.moveTo(centerGlobalX, sliceY); ctx3D.lineTo(centerGlobalX - sw, lEdgeY); ctx3D.stroke();
            ctx3D.strokeStyle = (i === 0) ? '#38bdf8' : `rgba(56, 189, 248, ${opacity * 0.35})`;
            ctx3D.beginPath(); ctx3D.moveTo(centerGlobalX, sliceY); ctx3D.lineTo(centerGlobalX + sw, rEdgeY); ctx3D.stroke();
        }
    }

    // Data Matrix Grid Assembly
    if (!tableBody) return; 
    tableBody.innerHTML = '';
    
    let stations = new Set();
    stations.add(dg.mBegin);
    stations.add(dg.mRAB);
    if (dg.lBaseBackTarget >= absMin && dg.lBaseBackTarget <= absMax) stations.add(Math.round(dg.lBaseBackTarget));
    if (dg.rBaseBackTarget >= absMin && dg.rBaseBackTarget <= absMax) stations.add(Math.round(dg.rBaseBackTarget));
    
    let startStep = Math.ceil(absMin / 25) * 25;
    let endStep = Math.floor(absMax / 25) * 25;
    for (let s = startStep; s <= endStep; s += 25) {
        stations.add(s);
    }
    
    // Sort array based on layout representation preference (Decreasing or Increasing order)
    let sortedStations = Array.from(stations).sort((a, b) => dg.isDecreasing ? b - a : a - b);
    
    sortedStations.forEach(s => {
        const tr = document.createElement('tr');
        
        if (Math.abs(s - currentInspectSt) < 12.5) {
            tr.className = 'row-inspect-active';
        }
        
        const lSlope = processSlopeInterpolation(s, true);
        const rSlope = processSlopeInterpolation(s, false);
        
        tr.innerHTML = `
            <td class="text-slate-300 font-bold py-2.5 px-4">${formatStation(s)}</td>
            <td class="py-2.5 px-4 ${lSlope >= 0 ? 'text-rose-400' : 'text-slate-400'}">${lSlope.toFixed(2)} %</td>
            <td class="py-2.5 px-4 ${rSlope >= 0 ? 'text-sky-400' : 'text-slate-400'}">${rSlope.toFixed(2)} %</td>
        `;
        tableBody.appendChild(tr);
    });
}