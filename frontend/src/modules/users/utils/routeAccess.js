export function routeAccess({ user, loading }, role) {
    if (loading) return "loading";
    if (!user) return "login";
    if (role && user.role !== role) return "denied";
    return "allowed";
}