/* eslint-env browser */

(() => {
  const link = document.getElementById("open-share-link");
  const input = document.getElementById("share-link");
  const copyButton = document.getElementById("copy-share-link");
  const emailLink = document.getElementById("email-share-link");
  const nativeButton = document.getElementById("native-share-link");
  const status = document.getElementById("share-status");

  if (
    !link ||
    !input ||
    !copyButton ||
    !emailLink ||
    !nativeButton ||
    !status
  ) {
    return;
  }

  const shareUrl = link.href;

  input.value = shareUrl;
  copyButton.disabled = false;

  emailLink.href = `mailto:?subject=${encodeURIComponent("A place you might like")}&body=${encodeURIComponent(shareUrl)}`;

  emailLink.classList.remove("is-hidden");

  copyButton.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      status.textContent = "Link copied.";
    } catch {
      input.focus();
      input.select();

      status.textContent = "Copy the selected link using Ctrl+C or Command+C.";
    }
  });

  if (typeof navigator.share === "function") {
    nativeButton.classList.remove("is-hidden");

    nativeButton.addEventListener("click", async () => {
      try {
        await navigator.share({
          title: "Places of Interest",
          url: shareUrl,
        });

        status.textContent = "Link shared.";
      } catch (error) {
        if (error.name !== "AbortError") {
          status.textContent = "Unable to open sharing. Try Copy Link instead.";
        }
      }
    });
  }
})();
