// Dashboard page functionality

document.addEventListener('DOMContentLoaded', async () => {
    // Require authentication
    if (!authService.requireAuth()) {
        return;
    }

    const logoutButton = document.getElementById('logoutButton');
    const apiStatus = document.getElementById('apiStatus');
    const statusText = document.getElementById('statusText');
    const statusDot = apiStatus.querySelector('.status-dot');
    const tokenInfo = document.getElementById('tokenInfo');

    // Handle logout
    const handleLogout = () => {
        authService.logout();
        window.location.href = '/';
    };

    logoutButton.addEventListener('click', handleLogout);

    // Initialize tab navigation
    initializeTabs();

    // Initialize API connection on page load
    const initializeAPI = async () => {
        statusText.textContent = 'Connecting to Prometric API...';

        try {
            const result = await prometricAPI.testConnection();

            if (result.success) {
                // Success
                statusText.textContent = 'Connected to Prometric API';
                statusDot.classList.add('connected');

                // Display token information
                displayTokenInfo(result);
            } else {
                // Error
                statusText.textContent = 'Failed to connect to API';
                statusDot.classList.add('error');

                // Display error information
                displayTokenError(result);
            }
        } catch (error) {
            console.error('Error initializing API:', error);
            statusText.textContent = 'Connection error';
            statusDot.classList.add('error');

            displayTokenError({ error: error.message });
        }
    };

    // Display token information
    const displayTokenInfo = (result) => {
        const tokenDisplay = document.createElement('div');
        tokenDisplay.innerHTML = `
            <p class="token-success">✓ Authentication successful</p>
            <p><strong>Token Type:</strong> ${result.tokenType || 'Bearer'}</p>
            <p><strong>Expires In:</strong> ${result.expiresIn || 'N/A'} seconds</p>
            <p><strong>Access Token (truncated):</strong></p>
            <pre>${result.token ? result.token.substring(0, 50) + '...' : 'N/A'}</pre>
        `;
        tokenInfo.innerHTML = '';
        tokenInfo.appendChild(tokenDisplay);
    };

    // Display error information
    const displayTokenError = (result) => {
        const errorDisplay = document.createElement('div');
        errorDisplay.innerHTML = `
            <p class="token-error">✗ Authentication failed</p>
            <p><strong>Error:</strong></p>
            <pre>${result.error || 'Unknown error occurred'}</pre>
            <p style="margin-top: 1rem; font-size: 0.75rem;">
                <strong>Note:</strong> Please check your .env configuration and ensure
                the Prometric API credentials are correct.
            </p>
        `;
        tokenInfo.innerHTML = '';
        tokenInfo.appendChild(errorDisplay);
    };

    // Initialize the API connection
    await initializeAPI();

    // Welcome message
    const user = authService.getUser();
    if (user) {
        console.log('Welcome,', user.username);
        console.log('Login time:', new Date(user.loginTime).toLocaleString());
    }

    // Initialize candidate form handler
    initializeCandidateForm();

    // Initialize AI Agent form handler
    initializeAiAgentForm();
});

// Tab navigation functionality
const initializeTabs = () => {
    const tabButtons = document.querySelectorAll('.tab-button');
    const tabContents = document.querySelectorAll('.tab-content');

    const handleTabClick = (event) => {
        const targetTab = event.target.getAttribute('data-tab');

        // Remove active class from all buttons and contents
        tabButtons.forEach(button => button.classList.remove('active'));
        tabContents.forEach(content => content.classList.remove('active'));

        // Add active class to clicked button
        event.target.classList.add('active');

        // Show corresponding content
        const targetContent = document.getElementById(`${targetTab}-tab`);
        if (targetContent) {
            targetContent.classList.add('active');
        }
    };

    tabButtons.forEach(button => {
        button.addEventListener('click', handleTabClick);
    });
};

// API call to get candidate confirmation
const getCandidateConfirmation = async (candidateNumber) => {
    try {
        console.log('🔍 Searching for candidate:', candidateNumber);

        const response = await fetch('/api/candidate/confirmation', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                candidateNumber: candidateNumber
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || `Request failed with status ${response.status}`);
        }

        const data = await response.json();
        console.log('✅ Confirmation retrieved successfully');

        return {
            success: true,
            data: data
        };
    } catch (error) {
        console.error('❌ Error getting confirmation:', error);
        return {
            success: false,
            error: error.message
        };
    }
};

// Candidate form functionality
const initializeCandidateForm = () => {
    const candidateForm = document.getElementById('candidateForm');
    const candidateNumberInput = document.getElementById('candidateNumber');
    const searchButton = document.getElementById('searchButton');
    const loader = searchButton.querySelector('.loader');
    const btnText = searchButton.querySelector('.btn-text');
    const resultContainer = document.getElementById('resultContainer');
    const resultContent = document.getElementById('resultContent');
    const clearResultButton = document.getElementById('clearResult');

    // Handle form submission
    const handleSubmit = async (event) => {
        event.preventDefault();

        const candidateNumber = candidateNumberInput.value.trim();

        if (!candidateNumber) {
            showError('Please enter a candidate number');
            return;
        }

        // Show loading state
        setLoadingState(true);

        // Call the API directly
        const result = await getCandidateConfirmation(candidateNumber);

        // Hide loading state
        setLoadingState(false);

        if (result.success) {
            // Display success result
            displayResult(result.data, candidateNumber);
        } else {
            // Display error
            displayError(result.error);
        }
    };

    // Display successful result
    const displayResult = (data, candidateNumber) => {
        console.log('🚀 displayResult function called with data:', data);
        let html = `
            <div class="result-success">
                ✓ Successfully processed ${data.totalRecords || data.records?.length || 0} record(s)
            </div>
            <div class="result-item">
                <span class="result-label">Candidate Number:</span>
                <span class="result-value">${candidateNumber}</span>
            </div>
        `;

        // Display each record
        if (data.records && data.records.length > 0) {
            html += `<div style="margin-top: 1.5rem;">`;

            data.records.forEach((record, index) => {
                // Use exam code if available, otherwise fallback to record number
                const recordTitle = record.examCode && record.examCode !== 'N/A'
                    ? `📋 ${record.examCode}`
                    : `📋 Record ${record.recordNumber || index + 1}`;

                html += `
                    <div style="background: white; padding: 1.25rem; margin-bottom: 1.25rem; border-radius: 0.5rem; border: 2px solid var(--border-color); box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
                        <h4 style="font-size: 1rem; font-weight: 700; margin-bottom: 1rem; color: var(--primary-color); border-bottom: 2px solid var(--primary-color); padding-bottom: 0.5rem;">
                            ${recordTitle}
                        </h4>

                        <!-- Candidate Information Section -->
                        <div style="margin-bottom: 1rem;">
                            <h5 style="font-size: 0.875rem; font-weight: 600; margin-bottom: 0.75rem; color: var(--text-primary); text-transform: uppercase; letter-spacing: 0.5px;">
                                👤 Candidate Information
                            </h5>
                            <div class="result-item" style="border: none; padding: 0.4rem 0;">
                                <span class="result-label">Eligibility ID:</span>
                                <span class="result-value" style="font-family: monospace; font-weight: 600;">${record.eligibilityId || 'N/A'}</span>
                            </div>
                            <div class="result-item" style="border: none; padding: 0.4rem 0;">
                                <span class="result-label">Candidate Name:</span>
                                <span class="result-value" style="font-weight: 600;">${record.firstName || 'N/A'} ${record.lastName || 'N/A'}</span>
                            </div>
                            <div class="result-item" style="border: none; padding: 0.4rem 0;">
                                <span class="result-label">Email Address:</span>
                                <span class="result-value">${record.emailAddress || 'N/A'}</span>
                            </div>
                            <div class="result-item" style="border: none; padding: 0.4rem 0;">
                                <span class="result-label">Appointment ID:</span>
                                <span class="result-value" style="font-family: monospace; font-weight: 600; color: var(--primary-color);">${record.appointmentId || 'N/A'}</span>
                            </div>
                        </div>

                        <!-- Exam Results Section -->
                        ${record.examResults && record.examResults.name !== 'N/A' ? `
                        <div style="margin-bottom: 0.5rem; padding-top: 1rem; border-top: 1px solid #e5e7eb;">
                            <h5 style="font-size: 0.875rem; font-weight: 600; margin-bottom: 0.75rem; color: var(--text-primary); text-transform: uppercase; letter-spacing: 0.5px;">
                                📊 Exam Results
                            </h5>
                            <div class="result-item" style="border: none; padding: 0.4rem 0;">
                                <span class="result-label">Exam Name:</span>
                                <span class="result-value" style="font-weight: 600;">${record.examResults.name || 'N/A'}</span>
                            </div>
                            <div class="result-item" style="border: none; padding: 0.4rem 0;">
                                <span class="result-label">Exam Form:</span>
                                <span class="result-value" style="font-family: monospace;">${record.examResults.formName || 'N/A'}</span>
                            </div>
                            <div class="result-item" style="border: none; padding: 0.4rem 0;">
                                <span class="result-label">Exam Start Date/Time:</span>
                                <span class="result-value">${record.examResults.startDateTime || 'N/A'}</span>
                            </div>
                            <div class="result-item" style="border: none; padding: 0.4rem 0;">
                                <span class="result-label">Grade:</span>
                                <span class="result-value" style="font-weight: 700; font-size: 1.1rem; padding: 0.25rem 0.75rem; border-radius: 0.25rem; background: ${record.examResults.grade === 'Pass' ? '#10b981' : record.examResults.grade === 'Fail' ? '#ef4444' : '#6b7280'}; color: white; display: inline-block;">
                                    ${record.examResults.grade === 'Pass' ? '✓ PASS' : record.examResults.grade === 'Fail' ? '✗ FAIL' : record.examResults.grade || 'N/A'}
                                </span>
                            </div>
                            ${(() => {
                                console.log('🔍 DEBUG: Checking scorePercent display condition');
                                console.log('   - scorePercent value:', record.examResults.scorePercent);
                                console.log('   - scorePercent type:', typeof record.examResults.scorePercent);
                                console.log('   - scorePercent !== null:', record.examResults.scorePercent !== null);
                                console.log('   - scorePercent !== undefined:', record.examResults.scorePercent !== undefined);
                                console.log('   - Full examResults object:', record.examResults);
                                
                                if (record.examResults.scorePercent !== null && record.examResults.scorePercent !== undefined) {
                                    console.log('   ✅ Condition met - should display score');
                                    return `
                            <div class="result-item" style="border: none; padding: 0.4rem 0;">
                                <span class="result-label">Score Percentage:</span>
                                <span class="result-value" style="font-weight: 600; font-size: 1rem; color: ${record.examResults.scorePercent >= 70 ? '#10b981' : record.examResults.scorePercent >= 50 ? '#f59e0b' : '#ef4444'};">
                                    ${record.examResults.scorePercent}%
                                </span>
                            </div>
                            `;
                                } else {
                                    console.log('   ❌ Condition not met - score will not display');
                                    return '';
                                }
                            })()}
                            ${record.examResults.scoreValue !== null && record.examResults.scoreMax !== null ? `
                            <div class="result-item" style="border: none; padding: 0.4rem 0;">
                                <span class="result-label">Score Value:</span>
                                <span class="result-value" style="font-family: monospace; color: var(--text-secondary);">
                                    ${record.examResults.scoreValue} / ${record.examResults.scoreMax}
                                </span>
                            </div>
                            ` : ''}
                        </div>
                        ` : `
                        <div style="margin-top: 1rem; padding-top: 1rem; border-top: 1px solid #e5e7eb;">
                            <div style="color: #6b7280; font-style: italic; text-align: center; padding: 0.75rem; background: #f9fafb; border-radius: 0.25rem;">
                                ℹ️ No exam results available yet
                            </div>
                        </div>
                        `}

                        ${record.error ? `
                        <div style="color: var(--error-color); font-size: 0.875rem; margin-top: 1rem; padding: 0.75rem; background: #fee; border-radius: 0.25rem; border-left: 3px solid var(--error-color);">
                            ⚠️ ${record.error}
                        </div>
                        ` : ''}
                    </div>
                `;
            });

            html += `</div>`;
        }

        resultContent.innerHTML = html;
        resultContainer.classList.remove('hidden');
    };

    // Display error
    const displayError = (errorMessage) => {
        const isNoResults = errorMessage && errorMessage.toLowerCase().includes('no results');

        resultContent.innerHTML = `
            <div class="result-error">
                ${isNoResults ? '🔍' : '✗'} ${errorMessage}
            </div>
            <p style="margin-top: 1rem; color: var(--text-secondary);">
                ${isNoResults
                    ? 'No eligibility records found for this candidate number. Please verify the number and try again.'
                    : 'Please check the candidate number and try again.'}
            </p>
        `;
        resultContainer.classList.remove('hidden');
    };

    // Show error message
    const showError = (message) => {
        alert(message); // You can replace this with a better notification system
    };

    // Set loading state
    const setLoadingState = (isLoading) => {
        if (isLoading) {
            searchButton.disabled = true;
            loader.classList.remove('hidden');
            btnText.textContent = 'Searching...';
        } else {
            searchButton.disabled = false;
            loader.classList.add('hidden');
            btnText.textContent = 'Get Confirmation';
        }
    };

    // Clear result
    const handleClearResult = () => {
        resultContainer.classList.add('hidden');
        resultContent.innerHTML = '';
        candidateNumberInput.value = '';
        candidateNumberInput.focus();
    };

    // Attach event listeners
    candidateForm.addEventListener('submit', handleSubmit);
    clearResultButton.addEventListener('click', handleClearResult);

    // Focus on input when page loads
    candidateNumberInput.focus();
};

// AI Agent form functionality
const initializeAiAgentForm = () => {
    const aiAgentForm = document.getElementById('aiAgentForm');
    const aiCandidateNumberInput = document.getElementById('aiCandidateNumber');
    const examFormInput = document.getElementById('examForm');
    const eligibilityEndDateInput = document.getElementById('eligibilityEndDate');
    const aiAgentSubmitButton = document.getElementById('aiAgentSubmitButton');
    const loader = aiAgentSubmitButton.querySelector('.loader');
    const btnText = aiAgentSubmitButton.querySelector('.btn-text');
    const resultContainer = document.getElementById('aiAgentResultContainer');
    const resultContent = document.getElementById('aiAgentResultContent');
    const clearResultButton = document.getElementById('clearAiAgentResult');

    // Handle form submission
    const handleSubmit = async (event) => {
        event.preventDefault();

        const candidateNumber = aiCandidateNumberInput.value.trim();
        const examForm = examFormInput.value.trim();
        const eligibilityEndDate = eligibilityEndDateInput.value.trim();

        if (!candidateNumber) {
            showAiAgentError('Please enter a candidate number');
            return;
        }

        if (!examForm) {
            showAiAgentError('Please select an exam form');
            return;
        }

        if (!eligibilityEndDate) {
            showAiAgentError('Please select an eligibility end date');
            return;
        }

        // Show loading state
        setAiAgentLoadingState(true);

        // Call the webhook endpoint
        const result = await triggerN8nWebhook(candidateNumber, examForm, eligibilityEndDate);

        // Hide loading state
        setAiAgentLoadingState(false);

        if (result.success) {
            // The server response structure: { success: true, data: { data: n8nResponse, candidateNumber, examForm, message: 'Webhook completed' } }
            const serverResponse = result.data;
            
            // Extract the actual n8n workflow response (nested in serverResponse.data)
            // This contains the real status and message from n8n
            const n8nResponse = serverResponse.data || serverResponse;
            
            // PRIORITIZE n8n response over server response - n8n has the actual status/message
            // The server adds a generic "Webhook completed" message, but we want the real n8n message
            const status = n8nResponse.status; // Only use n8n status, not server status
            const message = n8nResponse.message || n8nResponse.error || 'No message provided'; // Only use n8n message, ignore "Webhook completed"
            
            // Debug logging
            console.log('🔍 AI Agent Response Debug:', {
                serverResponse,
                n8nResponse,
                status,
                message,
                'Full n8nResponse': JSON.stringify(n8nResponse, null, 2)
            });
            
            // Get candidate number, exam form, and eligibility end date (from server response)
            const candidateNumber = serverResponse.candidateNumber;
            const examForm = serverResponse.examForm;
            const eligibilityEndDate = serverResponse.eligibilityEndDate;
            
            // Check if workflow was successful - explicitly check for FAILED status
            // Status must be exactly 'SUCCESS' (case-sensitive) to show success
            // Convert to uppercase for comparison to handle case variations
            const statusUpper = (status || '').toUpperCase();
            const isFailed = statusUpper === 'FAILED' || statusUpper === 'ERROR';
            const isSuccess = statusUpper === 'SUCCESS';
            
            // Prepare data object for display
            const displayData = {
                status: status,
                message: message,
                candidateNumber: candidateNumber,
                examForm: examForm,
                eligibilityEndDate: eligibilityEndDate
            };
            
            if (!status) {
                // No status found - this shouldn't happen, but treat as error
                console.error('⚠️ No status found in response:', n8nResponse);
                displayAiAgentError(message || 'No status returned from workflow', displayData);
            } else if (isFailed) {
                // n8n workflow completed but returned a FAILED status - show error in RED
                console.log('❌ Workflow failed with status:', status, 'Message:', message);
                // Always show error for FAILED status, never success
                displayAiAgentError(message || 'Workflow failed', displayData);
            } else if (isSuccess) {
                // Workflow was successful - show success in GREEN
                console.log('✅ Workflow succeeded with status:', status);
                displayAiAgentSuccess(displayData);
            } else {
                // Unknown status - treat as error to be safe
                console.log('⚠️ Unknown workflow status:', status);
                displayAiAgentError(message || `Unknown workflow status: ${status}`, displayData);
            }
        } else {
            displayAiAgentError(result.error);
        }
    };

    // Display success result
    const displayAiAgentSuccess = (data) => {
        // Determine the success message - use the message from n8n workflow
        const successMessage = data.message || 'Workflow completed successfully';
        const status = data.status || 'SUCCESS';
        
        resultContent.innerHTML = `
            <div class="result-success">
                ✓ ${successMessage}
            </div>
            <div class="result-item">
                <span class="result-label">Status:</span>
                <span class="result-value" style="font-weight: 600; color: var(--success-color);">${status}</span>
            </div>
            <div class="result-item">
                <span class="result-label">Candidate Number:</span>
                <span class="result-value">${data.candidateNumber || 'N/A'}</span>
            </div>
            <div class="result-item">
                <span class="result-label">Exam Form:</span>
                <span class="result-value">${data.examForm || 'N/A'}</span>
            </div>
            <div class="result-item">
                <span class="result-label">Eligibility End Date:</span>
                <span class="result-value">${data.eligibilityEndDate || 'N/A'}</span>
            </div>
        `;
        resultContainer.classList.remove('hidden');
    };

    // Display error
    const displayAiAgentError = (errorMessage, data = null) => {
        // Check if it's an n8n workflow error
        const isN8nError = errorMessage.includes('n8n') || errorMessage.includes('webhook');
        
        // Build error display with status if available
        let errorHtml = `
            <div class="result-error">
                ✗ ${errorMessage}
            </div>
        `;
        
        // Add status information if available
        if (data && data.status) {
            errorHtml += `
                <div class="result-item" style="margin-top: 1rem;">
                    <span class="result-label">Status:</span>
                    <span class="result-value" style="font-weight: 600; color: var(--error-color);">${data.status}</span>
                </div>
            `;
        }
        
        // Add candidate number and exam form if available
        if (data) {
            if (data.candidateNumber) {
                errorHtml += `
                    <div class="result-item">
                        <span class="result-label">Candidate Number:</span>
                        <span class="result-value">${data.candidateNumber}</span>
                    </div>
                `;
            }
            if (data.examForm) {
                errorHtml += `
                    <div class="result-item">
                        <span class="result-label">Exam Form:</span>
                        <span class="result-value">${data.examForm}</span>
                    </div>
                `;
            }
            if (data.eligibilityEndDate) {
                errorHtml += `
                    <div class="result-item">
                        <span class="result-label">Eligibility End Date:</span>
                        <span class="result-value">${data.eligibilityEndDate}</span>
                    </div>
                `;
            }
        }
        
        errorHtml += `
            <p style="margin-top: 1rem; color: var(--text-secondary); font-size: 0.875rem;">
                ${isN8nError 
                    ? 'The n8n workflow encountered an error. Please check:<br>1. The webhook node is set to "Wait for Response"<br>2. The "Respond to Webhook" node has valid JSON<br>3. The workflow is activated and running correctly'
                    : 'Please check your inputs and try again. If the problem persists, check the server logs.'}
            </p>
        `;
        
        resultContent.innerHTML = errorHtml;
        resultContainer.classList.remove('hidden');
    };

    // Show error message
    const showAiAgentError = (message) => {
        alert(message);
    };

    // Set loading state
    const setAiAgentLoadingState = (isLoading) => {
        if (isLoading) {
            aiAgentSubmitButton.disabled = true;
            loader.classList.remove('hidden');
            btnText.textContent = 'Submitting...';
        } else {
            aiAgentSubmitButton.disabled = false;
            loader.classList.add('hidden');
            btnText.textContent = 'Submit Query';
        }
    };

    // Clear result
    const handleClearResult = () => {
        resultContainer.classList.add('hidden');
        resultContent.innerHTML = '';
        aiCandidateNumberInput.value = '';
        examFormInput.value = '';
        eligibilityEndDateInput.value = '';
        aiCandidateNumberInput.focus();
    };

    // Attach event listeners
    aiAgentForm.addEventListener('submit', handleSubmit);
    clearResultButton.addEventListener('click', handleClearResult);

    // Focus on input when tab is activated
    const aiAgentTab = document.getElementById('ai-agent-tab');
    if (aiAgentTab) {
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                if (mutation.type === 'attributes' && mutation.attributeName === 'class') {
                    if (aiAgentTab.classList.contains('active')) {
                        aiCandidateNumberInput.focus();
                    }
                }
            });
        });
        observer.observe(aiAgentTab, { attributes: true });
    }
};

// API call to trigger n8n webhook
const triggerN8nWebhook = async (candidateNumber, examForm, eligibilityEndDate) => {
    try {
        console.log('🚀 Triggering n8n webhook:', { candidateNumber, examForm, eligibilityEndDate });

        const response = await fetch('/api/webhook/n8n', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                candidateNumber: candidateNumber,
                examForm: examForm,
                eligibilityEndDate: eligibilityEndDate
            })
        });

        if (!response.ok) {
            let errorData;
            try {
                errorData = await response.json();
            } catch (e) {
                // If response is not JSON, get text
                const errorText = await response.text();
                throw new Error(errorText || `Request failed with status ${response.status}`);
            }
            
            // Build detailed error message
            let errorMessage = errorData.error || `Request failed with status ${response.status}`;
            if (errorData.details) {
                errorMessage += `: ${errorData.details}`;
            }
            
            throw new Error(errorMessage);
        }

        const data = await response.json();
        console.log('✅ Webhook triggered successfully');

        return {
            success: true,
            data: data
        };
    } catch (error) {
        console.error('❌ Error triggering webhook:', error);
        return {
            success: false,
            error: error.message
        };
    }
};
