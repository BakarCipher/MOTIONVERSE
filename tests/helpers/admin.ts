export function getTestAdmin() {
  const email = process.env.TEST_ADMIN_EMAIL ?? process.env.DEV_ADMIN_EMAIL;
  const password = process.env.TEST_ADMIN_PASSWORD ?? process.env.DEV_ADMIN_PASSWORD;
  if (!email || !password)
    throw new Error(
      'Configure private TEST_ADMIN_EMAIL/TEST_ADMIN_PASSWORD or DEV_ADMIN_EMAIL/DEV_ADMIN_PASSWORD before authenticated tests.',
    );
  return { email: email.toLowerCase(), password };
}
