function initializeChecklist() {
  const form = document.getElementById('checklistForm');
  const progressFill = document.getElementById('progressFill');
  const progressPercent = document.getElementById('progressPercent');
  const progressLabel = document.getElementById('progressLabel');
  const progressHint = document.getElementById('progressHint');
  const statusChip = document.getElementById('statusChip');
  const finalDecision = document.getElementById('finalDecision');
  const decisionText = document.getElementById('decisionText');
  const resetBtn = document.getElementById('resetBtn');
  const clearSignatureBtn = document.getElementById('clearSignature');
  const downloadSummaryBtn = document.getElementById('downloadSummary');
  const canvas = document.getElementById('signaturePad');

  if (
    !form ||
    !progressFill ||
    !progressPercent ||
    !progressLabel ||
    !progressHint ||
    !statusChip ||
    !finalDecision ||
    !decisionText ||
    !resetBtn ||
    !clearSignatureBtn ||
    !downloadSummaryBtn ||
    !canvas
  ) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const questionCards = [...document.querySelectorAll('.question-card')];
  const questionNames = questionCards.map(card => card.dataset.question);
  let drawing = false;
  let hasSignature = false;

  function resizeCanvasForDisplay() {
    const ratio = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const oldImage = hasSignature ? ctx.getImageData(0, 0, canvas.width, canvas.height) : null;

    canvas.width = rect.width * ratio;
    canvas.height = rect.height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 2.5;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, rect.width, rect.height);

    if (oldImage) {
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = oldImage.width;
      tempCanvas.height = oldImage.height;
      tempCanvas.getContext('2d').putImageData(oldImage, 0, 0);
      ctx.drawImage(tempCanvas, 0, 0, rect.width, rect.height);
    }
  }

  function getPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const source = event.touches ? event.touches[0] : event;
    return {
      x: source.clientX - rect.left,
      y: source.clientY - rect.top,
    };
  }

  function startDrawing(event) {
    event.preventDefault();
    drawing = true;
    const point = getPoint(event);
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
    hasSignature = true;
    updateProgress();
  }

  function draw(event) {
    if (!drawing) return;
    event.preventDefault();
    const point = getPoint(event);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
  }

  function stopDrawing() {
    drawing = false;
  }

  function clearSignature() {
    hasSignature = false;
    resizeCanvasForDisplay();
    updateProgress();
  }

  function setDefaultDate() {
    const dateField = form.querySelector('input[name="date"]');
    if (!dateField || dateField.value) return;

    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    dateField.value = `${yyyy}-${mm}-${dd}`;
  }

  function updateQuestionState(card) {
    const question = card.dataset.question;
    const selected = form.querySelector(`input[name="${question}"]:checked`);
    const commentField = card.querySelector('.comment-field');
    const commentTextarea = commentField?.querySelector('textarea');

    if (!commentField || !commentTextarea) return;

    if (selected && selected.value === 'no') {
      card.classList.add('fail');
      commentField.classList.remove('hidden');
      commentTextarea.required = true;
    } else {
      card.classList.remove('fail');
      commentField.classList.add('hidden');
      commentTextarea.required = false;
      commentTextarea.value = '';
    }
  }

  function getRequiredUnits() {
    const requiredTextInputs = [
      ...form.querySelectorAll('input[required]:not([type="radio"]):not([type="checkbox"]), select[required], textarea[required]'),
    ];
    const requiredCheckboxes = [...form.querySelectorAll('input[type="checkbox"][required]')];
    const radioGroups = [...new Set([...form.querySelectorAll('input[type="radio"][required]')].map(input => input.name))];

    return {
      requiredTextInputs,
      requiredCheckboxes,
      radioGroups,
    };
  }

  function countProgress() {
    questionCards.forEach(updateQuestionState);

    const { requiredTextInputs, requiredCheckboxes, radioGroups } = getRequiredUnits();
    const total = requiredTextInputs.length + requiredCheckboxes.length + radioGroups.length + 1;
    let completed = 0;

    requiredTextInputs.forEach(input => {
      if (input.value.trim() !== '') completed += 1;
    });

    requiredCheckboxes.forEach(input => {
      if (input.checked) completed += 1;
    });

    radioGroups.forEach(name => {
      if (form.querySelector(`input[name="${name}"]:checked`)) completed += 1;
    });

    if (hasSignature) completed += 1;

    return {
      completed,
      total,
      percent: total === 0 ? 0 : Math.round((completed / total) * 100),
    };
  }

  function getNoAnswers() {
    return questionNames.filter(name => {
      const selected = form.querySelector(`input[name="${name}"]:checked`);
      return selected && selected.value === 'no';
    });
  }

  function updateDecision(percent, noAnswers) {
    const valid = form.checkValidity();

    if (percent === 100 && noAnswers.length === 0 && valid) {
      statusChip.textContent = 'Ready for Authorization';
      statusChip.className = 'status-good';
      finalDecision.textContent = 'Authorized to Proceed';
      finalDecision.className = 'status-good';
      decisionText.textContent = 'All required fields are complete, all critical controls are marked YES, and the checklist is ready for pre-work authorization.';
      progressLabel.textContent = 'Checklist complete';
      progressHint.textContent = 'All critical controls are in place.';
      return;
    }

    if (noAnswers.length > 0) {
      statusChip.textContent = 'Attention Required';
      statusChip.className = 'status-bad';
      finalDecision.textContent = 'Conditional / Hold Point';
      finalDecision.className = 'status-bad';
      decisionText.textContent = `One or more critical controls are marked NO (${noAnswers.length}). Corrective action is required before the task can be authorized.`;
      progressLabel.textContent = 'Issues identified';
      progressHint.textContent = 'Review failed items and add corrective actions.';
      return;
    }

    statusChip.textContent = 'In Progress';
    statusChip.className = 'status-warn';
    finalDecision.textContent = 'Authorization Pending';
    finalDecision.className = 'status-warn';
    decisionText.textContent = 'Complete the checklist to determine whether the task is ready for authorization.';
    progressLabel.textContent = percent < 25 ? 'Not started' : percent < 75 ? 'Partially complete' : 'Almost complete';
    progressHint.textContent = 'Complete the required fields to unlock final authorization.';
  }

  function updateProgress() {
    const { percent } = countProgress();
    progressFill.style.width = `${percent}%`;
    progressPercent.textContent = `${percent}%`;

    const noAnswers = getNoAnswers();
    updateDecision(percent, noAnswers);
  }

  function validateSignaturePresent() {
    if (!hasSignature) {
      alert('Please add a signature in the signature area before authorizing the checklist.');
      return false;
    }
    return true;
  }

  function handleSubmit(event) {
    event.preventDefault();
    updateProgress();

    if (!form.reportValidity()) return;
    if (!validateSignaturePresent()) return;

    const noAnswers = getNoAnswers();
    if (noAnswers.length > 0) {
      alert('Checklist captured as CONDITIONAL / ATTENTION REQUIRED. One or more critical controls are marked NO. Review corrective actions before authorizing work.');
    } else {
      alert('Checklist authorized successfully. This front-end version is ready to connect to a database, email, or PDF workflow next.');
    }
  }

  function handleReset() {
    form.reset();
    clearSignature();
    setDefaultDate();
    questionCards.forEach(updateQuestionState);
    updateProgress();
  }

  function downloadSummary() {
    const data = new FormData(form);
    const lines = [];
    lines.push('PRE-WORK AUTHORIZATION CHECKLIST SUMMARY');
    lines.push('Working at Heights');
    lines.push('');
    lines.push(`Team Leader: ${data.get('teamLeader') || ''}`);
    lines.push(`Date: ${data.get('date') || ''}`);
    lines.push(`Site: ${data.get('site') || ''}`);
    lines.push(`Supervisor: ${data.get('supervisor') || ''}`);
    lines.push(`Task: ${data.get('task') || ''}`);
    lines.push(`Height: ${data.get('height') || ''}`);
    lines.push(`Access Method: ${data.get('accessMethod') || ''}`);
    lines.push(`Weather: ${data.get('weather') || ''}`);
    lines.push('');
    lines.push('AUTHORIZATION RESPONSES');

    questionNames.forEach((name, index) => {
      lines.push(`${index + 1}. ${name}: ${(data.get(name) || '').toUpperCase()}`);
      const comment = data.get(`${name}_comment`);
      if (comment) lines.push(`   Comment: ${comment}`);
    });

    lines.push('');
    lines.push(`Additional Notes: ${data.get('notes') || ''}`);
    lines.push(`Digital Sign-Off Name: ${data.get('typedName') || ''}`);
    lines.push(`Signature Added: ${hasSignature ? 'YES' : 'NO'}`);

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pre_work_authorization_summary.txt';
    link.click();
    URL.revokeObjectURL(url);
  }

  window.addEventListener('resize', resizeCanvasForDisplay);
  canvas.addEventListener('mousedown', startDrawing);
  canvas.addEventListener('mousemove', draw);
  canvas.addEventListener('mouseup', stopDrawing);
  canvas.addEventListener('mouseleave', stopDrawing);
  canvas.addEventListener('touchstart', startDrawing, { passive: false });
  canvas.addEventListener('touchmove', draw, { passive: false });
  canvas.addEventListener('touchend', stopDrawing);

  form.addEventListener('input', updateProgress);
  form.addEventListener('change', updateProgress);
  form.addEventListener('submit', handleSubmit);
  resetBtn.addEventListener('click', handleReset);
  clearSignatureBtn.addEventListener('click', clearSignature);
  downloadSummaryBtn.addEventListener('click', downloadSummary);

  setDefaultDate();
  resizeCanvasForDisplay();
  questionCards.forEach(updateQuestionState);
  updateProgress();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeChecklist);
} else {
  initializeChecklist();
}
