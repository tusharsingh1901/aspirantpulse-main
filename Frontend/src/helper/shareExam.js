export const shareExam = (title) => {
  const shareText = `Check this government exam on AspirantPulse: ${title}\n${window.location.href}`;
  if (navigator.share) {
    navigator.share({ text: shareText }).catch(() => {});
    return;
  }
  navigator.clipboard.writeText(window.location.href).catch(() => {});
};

export const shareScheme = shareExam;
