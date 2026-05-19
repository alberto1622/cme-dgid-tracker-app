export function generateBreadcrumb(pathname: string) {
  const parts = pathname.split("/").filter(Boolean); // remove first empty segment

  return [
    {
      title: "Accueil",
      href: "/",
    },
    ...parts.map((part, index) => ({
      title: decodeURIComponent(part.charAt(0).toUpperCase() + part.slice(1)),
      href: "/" + parts.slice(0, index + 1).join("/"),
    })),
  ];
}
