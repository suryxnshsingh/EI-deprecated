// Teacher sessions are JWTs that expire after 1 hour. When the API rejects the token,
// send the teacher to sign in again and bring them back to the page they were on.
import axios from 'axios';

const isRejectedToken = (error) => {
  const status = error?.response?.status;
  const message = error?.response?.data?.error;
  // 401 "Access denied" = no token, 403 "Invalid token" = expired or tampered.
  // Other 403s (e.g. "Forbidden" on someone else's report) are real permission errors.
  return (status === 401 && message === 'Access denied') || (status === 403 && message === 'Invalid token');
};

let redirecting = false;

export function installSessionExpiryHandler() {
  axios.interceptors.response.use(undefined, (error) => {
    // Only for signed-in teachers; HOD browsing has no token and must not be redirected.
    if (!redirecting && localStorage.getItem('token') && isRejectedToken(error)) {
      redirecting = true;
      localStorage.removeItem('token');
      const next = window.location.pathname + window.location.search;
      window.location.assign(`/signin?expired=1&next=${encodeURIComponent(next)}`);
    }
    return Promise.reject(error);
  });
}

// Only allow same-site paths as the post-login destination.
export function safeNextPath(raw) {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/signin')) return null;
  return raw;
}
