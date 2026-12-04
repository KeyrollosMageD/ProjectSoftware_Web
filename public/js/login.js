/**
 * public/js/login.js
 * ------------------
 * Handles user login, account registration, and one-click demo login on login.html.
 */

(function () {
  // Always display the login page when visiting "/" or "/login.html".
  // Redirect to "/dashboard.html" only after a successful login/registration.

  // Bind the sun/moon theme toggle button in the login page navigation bar
  UI.bindThemeToggle(document.getElementById('login-theme-btn'));

  let mode = 'login'; // 'login' or 'register'

  const tabLogin = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');
  const nameGroup = document.getElementById('name-group');
  const nameInput = document.getElementById('name-input');
  const emailInput = document.getElementById('email-input');
  const passwordInput = document.getElementById('password-input');
  const headingEl = document.getElementById('auth-heading');
  const subtextEl = document.getElementById('auth-subtext');
  const errorBox = document.getElementById('auth-error');
  const submitBtn = document.getElementById('submit-btn');
  const demoBtn = document.getElementById('demo-login-btn');
  const authForm = document.getElementById('auth-form');

  // Switch between Sign In and Create Account modes
  function setMode(nextMode) {
    mode = nextMode;
    errorBox.classList.add('hidden');

    if (mode === 'login') {
      tabLogin.classList.add('active');
      tabRegister.classList.remove('active');
      nameGroup.classList.add('hidden');
      nameInput.required = false;
      headingEl.textContent = 'Welcome Back';
      subtextEl.textContent = 'Sign in as a Student / Dev Team user to access your workspace.';
      submitBtn.textContent = 'Sign In';
    } else {
      tabRegister.classList.add('active');
      tabLogin.classList.remove('active');
      nameGroup.classList.remove('hidden');
      nameInput.required = true;
      emailInput.value = '';
      passwordInput.value = '';
      headingEl.textContent = 'Create Account';
      subtextEl.textContent = 'Register a new Student / Dev Team account.';
      submitBtn.textContent = 'Create Account';
    }
  }

  tabLogin.addEventListener('click', () => setMode('login'));
  tabRegister.addEventListener('click', () => setMode('register'));

  // Handle form submission
  authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBox.classList.add('hidden');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Please wait...';

    try {
      const email = emailInput.value.trim();
      const password = passwordInput.value;

      const result =
        mode === 'login'
          ? await API.login(email, password)
          : await API.register(nameInput.value.trim(), email, password);

      API.setToken(result.token);
      window.location.href = '/dashboard.html';
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.classList.remove('hidden');
      submitBtn.disabled = false;
      submitBtn.textContent = mode === 'login' ? 'Sign In' : 'Create Account';
    }
  });

  // One-click login with pre-seeded CF313 demo user
  demoBtn.addEventListener('click', async () => {
    errorBox.classList.add('hidden');
    demoBtn.disabled = true;
    try {
      const result = await API.login('student@reqstudio.edu', 'Password123!');
      API.setToken(result.token);
      window.location.href = '/dashboard.html';
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.classList.remove('hidden');
      demoBtn.disabled = false;
    }
  });
})();
