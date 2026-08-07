const fieldPatterns = {
  major: /(?:major|field of study|studying|degree in|degree subject)\s*[:\-]?\s*([A-Za-z0-9 &]+?)(?=\.|,|;|\n|$)/i,
  degree: /(?:bachelor|master|phd|doctorate|mba|undergraduate|graduate|high school|diploma|associate)/i,
  gpa: /(?:gpa|grade point average|cgpa)\s*(?:[:=]?\s*)?(\d(?:\.\d{1,2})?)/i,
  year: /(?:third|second|first|fourth|senior|freshman|sophomore|junior|final year|last year|year\s*[0-9])/i,
  experience: /(?:internship|project|research|volunteer|hackathon|competition|leadership|work experience)/i,
  skills: /(?:skills? include|experienced in|proficient in|familiar with|knowledge of)\s*([A-Za-z0-9, &]+?)(?=\.|,|;|\n|$)/i,
  location: /(?:from|based in|located in|residing in|country of residence|nationality)\s*[:\-]?\s*([A-Za-z ]+?)(?=\.|,|;|\n|$)/i,
  interests: /(?:interested in|passionate about|focus(?:ing)? on)\s*([A-Za-z0-9, &]+?)(?=\.|,|;|\n|$)/i,
  awards: /(?:award|scholarship|honor|recognition|recipient of)\s*([A-Za-z0-9, &]+?)(?=\.|,|;|\n|$)/i,
  deadline: /(?:deadline|apply by|application deadline|due date)\s*[:\-]?\s*([A-Za-z0-9,\/\- ]+?)(?=\.|,|;|\n|$)/i,
  targetGroups: /(?:women|underrepresented|low[- ]income|first[- ]generation|remote|rural|international|veteran|disabled|LGBTQ\+?)/i,
};

const opportunityPatterns = {
  field: /(?:stem|computer science|engineering|business|arts|data science|mathematics|humanities|social science|design|health)/i,
  minGpa: /(?:minimum gpa|min gpa|required gpa|gpa of at least|at least a gpa of)\s*(\d(?:\.\d{1,2})?)/i,
  location: /(?:US|United States|global|worldwide|remote|international|Asia|Europe|Africa|Americas|Canada|Mexico|UK|United Kingdom|Australia)/i,
  level: /(?:undergraduate|graduate|masters|phd|postgraduate|high school|college student|graduate student)/i,
  duration: /(?:summer|semester|year-long|year long|six months|three months|short-term)/i,
  experience: /(?:prior experience|previous experience|at least .* years|2 years|1 year|internship experience)/i,
  award: /(?:scholarship|fellowship|grant|competition|hackathon|challenge)/i,
  exclusive: /(?:women|underrepresented|low[- ]income|first[- ]generation|minority|disabled|LGBTQ\+?)/i,
};

function captureField(input, pattern, fallback) {
  const match = input.match(pattern);
  if (!match || !match[0]) {
    return fallback;
  }
  const value = match[1] !== undefined ? match[1] : match[0];
  if (typeof value !== 'string') {
    console.warn('captureField got non-string match value', { pattern, match });
    return fallback;
  }
  return value.trim() || fallback;
}

function parseProfileText(text) {
  const normalized = text.replace(/\s+/g, ' ').trim();
  const profile = {
    original: normalized,
    major: captureField(normalized, fieldPatterns.major, 'Unspecified'),
    degree: captureField(normalized, fieldPatterns.degree, 'Unspecified'),
    gpa: captureField(normalized, fieldPatterns.gpa, 'Unknown'),
    year: captureField(normalized, fieldPatterns.year, 'Unknown'),
    location: captureField(normalized, fieldPatterns.location, 'Unknown'),
    interests: captureField(normalized, fieldPatterns.interests, 'Unspecified'),
    skills: captureField(normalized, fieldPatterns.skills, 'Unspecified'),
    awards: captureField(normalized, fieldPatterns.awards, 'None detected'),
    experience: fieldPatterns.experience.test(normalized) ? 'Detected' : 'Not detected',
  };
  return profile;
}

function parseOpportunityText(text) {
  const normalized = text.replace(/\s+/g, ' ').trim();
  const minGpaMatch = normalized.match(opportunityPatterns.minGpa);
  const locationMatch = normalized.match(opportunityPatterns.location);
  const levelMatch = normalized.match(opportunityPatterns.level);
  const exclusiveMatch = normalized.match(opportunityPatterns.exclusive);
  const fieldMatch = normalized.match(opportunityPatterns.field);
  const awardMatch = normalized.match(opportunityPatterns.award);

  return {
    original: normalized,
    requiredField: fieldMatch ? fieldMatch[0] : 'Not specified',
    requiredLevel: levelMatch ? levelMatch[0] : 'Open to all levels',
    minimumGpa: minGpaMatch ? minGpaMatch[1] : 'No minimum detected',
    location: locationMatch ? locationMatch[0] : 'Global or unspecified',
    preferredExperience: experienceDescription(normalized),
    exclusivity: exclusiveMatch ? exclusiveMatch[0] : 'Open to all applicants',
    opportunityType: awardMatch ? awardMatch[0] : 'Opportunity',
  };
}

function experienceDescription(input) {
  const match = input.match(opportunityPatterns.experience);
  if (!match) {
    return 'Not explicitly required';
  }
  return match[0];
}

function parseNumber(value) {
  const num = parseFloat(value);
  return Number.isFinite(num) ? num : null;
}

function escapeForRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function analyzeEligibility(profile, opportunity) {
  const points = [];
  const recs = [];
  let score = 0;
  let maxScore = 0;

  const profileGpa = parseNumber(profile.gpa);
  const minGpa = parseNumber(opportunity.minimumGpa);

  if (minGpa !== null) {
    maxScore += 2;
    if (profileGpa !== null) {
      if (profileGpa >= minGpa) {
        score += 2;
        points.push(`GPA matches requirement: ${profile.gpa} >= ${opportunity.minimumGpa}`);
      } else {
        points.push(`GPA may be too low: ${profile.gpa} vs required ${opportunity.minimumGpa}`);
      }
    } else {
      points.push('No clear GPA found in the profile. Confirm with your transcript.');
    }
  }

  maxScore += 2;
  const fieldMatch = opportunity.requiredField !== 'Not specified' && profile.major.toLowerCase().includes(opportunity.requiredField.toLowerCase());
  if (fieldMatch) {
    score += 2;
    points.push(`Field alignment found: major includes ${opportunity.requiredField}.`);
  } else if (opportunity.requiredField !== 'Not specified') {
    points.push(`Field may not match exactly: opportunity asks for ${opportunity.requiredField}, profile says ${profile.major}.`);
  } else {
    points.push('Opportunity does not specify a single field limitation, so your profile may still be a good fit.');
  }

  maxScore += 1;
  const levelMatch = opportunity.requiredLevel === 'Open to all levels' || profile.degree.toLowerCase().includes(opportunity.requiredLevel.toLowerCase()) || profile.year.toLowerCase().includes(opportunity.requiredLevel.toLowerCase());
  if (levelMatch) {
    score += 1;
    points.push(`Education level appears compatible with ${opportunity.requiredLevel}.`);
  } else {
    points.push(`Education level may be unclear relative to requirement: ${opportunity.requiredLevel}.`);
  }

  maxScore += 1;
  const experienceOK = opportunity.preferredExperience !== 'Not explicitly required' ? profile.experience === 'Detected' : true;
  if (experienceOK) {
    score += 1;
    points.push(`Experience requirement is satisfied or not strictly required.`);
  } else {
    points.push(`Opportunity indicates experience, but profile does not clearly show prior related experience.`);
  }

  const locationMatch = opportunity.location === 'Global or unspecified' || profile.location.toLowerCase().includes(opportunity.location.toLowerCase()) || opportunity.location.toLowerCase().includes('global');
  maxScore += 1;
  if (locationMatch) {
    score += 1;
    points.push(`Location is compatible with opportunity.`);
  } else {
    points.push(`Location may not align: opportunity location is ${opportunity.location}, profile location is ${profile.location}.`);
  }

  if (opportunity.exclusivity !== 'Open to all applicants') {
    maxScore += 1;
    const exclusivityPattern = new RegExp(escapeForRegExp(opportunity.exclusivity), 'i');
    if (exclusivityPattern.test(profile.original)) {
      score += 1;
      points.push(`Eligibility group match detected for ${opportunity.exclusivity}.`);
    } else {
      points.push(`Opportunity targets ${opportunity.exclusivity}; please confirm whether you belong to that group.`);
      recs.push('If you belong to the targeted group, mention it explicitly in the profile or application.');
    }
  }

  const ratio = maxScore ? score / maxScore : 1;
  let verdict = 'Eligible';
  let badgeColor = 'var(--success)';
  let message = 'Your profile shows strong alignment with the opportunity requirements.';

  if (maxScore === 0) {
    verdict = 'Eligible';
    badgeColor = 'var(--success)';
    message = 'No strict requirements were detected, so the opportunity appears broadly accessible.';
  } else if (ratio < 0.55) {
    verdict = 'Likely not eligible';
    badgeColor = 'var(--danger)';
    message = 'Significant gaps exist between your profile and the opportunity requirements. Review the mismatch details below.';
  } else if (ratio < 0.85) {
    verdict = 'Likely eligible';
    badgeColor = 'var(--warning)';
    message = 'Your profile has some alignment. Strengthen the weaker areas before applying.';
  }

  if (!profile.gpa || profile.gpa === 'Unknown') {
    recs.push('Add a clear GPA statement to your profile text if one exists.');
  }
  if (opportunity.minimumGpa && minGpa !== null && profileGpa !== null && profileGpa < minGpa) {
    recs.push('Consider opportunities with lower GPA thresholds or build a stronger academic narrative before applying.');
  }
  if (opportunity.requiredField !== 'Not specified' && !fieldMatch) {
    recs.push(`Emphasize transferable skills or update your major/field text to match ${opportunity.requiredField}.`);
  }
  if (opportunity.preferredExperience !== 'Not explicitly required' && profile.experience === 'Not detected') {
    recs.push('Describe related projects, internships, or volunteer roles more clearly to demonstrate experience.');
  }
  if (opportunity.location !== 'Global or unspecified' && !locationMatch) {
    recs.push('Confirm whether geographic requirements are flexible, or search for opportunities open to your region.');
  }
  if (opportunity.exclusivity !== 'Open to all applicants') {
    recs.push('If you belong to the targeted group, mention it explicitly in the profile or application.');
  }
  if (recs.length === 0) {
    recs.push('Your profile appears well matched. Prepare a strong application narrative and submit before the deadline.');
  }

  return {
    verdict,
    badgeColor,
    message,
    points,
    recommendations: recs,
  };
}

function renderStructured(preElement, object) {
  preElement.textContent = JSON.stringify(object, null, 2);
}

function renderList(container, items) {
  container.innerHTML = '';
  items.forEach(item => {
    const li = document.createElement('li');
    li.textContent = item;
    container.appendChild(li);
  });
}

function renderSummaryBlock(container, title, content) {
  const block = document.createElement('div');
  block.className = 'summary-item';
  block.innerHTML = `<strong>${title}</strong><p>${content}</p>`;
  container.appendChild(block);
}

function renderProfileSummary(container, profile) {
  container.innerHTML = '';
  renderSummaryBlock(container, 'Major / Field', profile.major);
  renderSummaryBlock(container, 'Degree / Level', profile.degree);
  renderSummaryBlock(container, 'Year', profile.year);
  renderSummaryBlock(container, 'GPA', profile.gpa);
  renderSummaryBlock(container, 'Location', profile.location);
  renderSummaryBlock(container, 'Skills & Interests', `${profile.skills}. ${profile.interests}.`);
  renderSummaryBlock(container, 'Experience', profile.experience);
  renderSummaryBlock(container, 'Awards', profile.awards);
}

function renderOpportunitySummary(container, opportunity) {
  container.innerHTML = '';
  renderSummaryBlock(container, 'Opportunity type', opportunity.opportunityType);
  renderSummaryBlock(container, 'Required field', opportunity.requiredField);
  renderSummaryBlock(container, 'Required level', opportunity.requiredLevel);
  renderSummaryBlock(container, 'Minimum GPA', opportunity.minimumGpa);
  renderSummaryBlock(container, 'Location', opportunity.location);
  renderSummaryBlock(container, 'Experience preference', opportunity.preferredExperience);
  renderSummaryBlock(container, 'Exclusivity', opportunity.exclusivity);
}

function debounce(fn, delay) {
  let timeoutId;
  return (...args) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}

const profileInput = document.getElementById('profileInput');
const opportunityInput = document.getElementById('opportunityInput');
const analyzeButton = document.getElementById('analyzeButton');
const resultsSection = document.getElementById('results');
const verdictBadge = document.getElementById('verdictBadge');
const verdictTitle = document.getElementById('verdictTitle');
const verdictMessage = document.getElementById('verdictMessage');
const profileSummary = document.getElementById('profileSummary');
const opportunitySummary = document.getElementById('opportunitySummary');
const analysisPoints = document.getElementById('analysisPoints');
const recommendations = document.getElementById('recommendations');

function runAnalysis() {
  const profileText = profileInput.value.trim();
  const opportunityText = opportunityInput.value.trim();

  if (!profileText || !opportunityText) {
    return;
  }

  const profile = parseProfileText(profileText);
  const opportunity = parseOpportunityText(opportunityText);
  const analysis = analyzeEligibility(profile, opportunity);

  const verdictIcons = {
    'Eligible': '✔️',
    'Likely eligible': '⭐',
    'Likely not eligible': '⚠️',
  };

  verdictBadge.innerHTML = `<span class="badge-icon">${verdictIcons[analysis.verdict] || 'ℹ️'}</span><span>${analysis.verdict}</span>`;
  verdictBadge.style.background = analysis.badgeColor;
  verdictTitle.textContent = analysis.verdict;
  verdictMessage.textContent = analysis.message;

  renderProfileSummary(profileSummary, profile);
  renderOpportunitySummary(opportunitySummary, opportunity);
  renderList(analysisPoints, analysis.points);
  renderList(recommendations, analysis.recommendations);

  resultsSection.classList.remove('hidden');
}

const autoAnalyze = debounce(runAnalysis, 550);

if (!analyzeButton) {
  console.error('Analyze button not found.');
} else {
  analyzeButton.addEventListener('click', () => {
    if (!profileInput.value.trim() || !opportunityInput.value.trim()) {
      alert('Please enter both a student profile and an opportunity description.');
      return;
    }
    runAnalysis();
  });
  profileInput.addEventListener('input', autoAnalyze);
  opportunityInput.addEventListener('input', autoAnalyze);
}
