<script setup lang="ts">
import { nextTick, watch } from "vue";
import { storeToRefs } from "pinia";
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "./stores/auth";
import { useBookingsStore } from "./stores/bookings";
import NotificationToasts from "./components/NotificationToasts.vue";

const auth = useAuthStore();
const { user, isLoggedIn, isOrganiser } = storeToRefs(auth);
const bookings = useBookingsStore();
const { totalSeats } = storeToRefs(bookings);
const router = useRouter();
const route = useRoute();

const ROUTE_TITLES: Record<string, string> = {
  events: "Upcoming events",
  login: "Log in",
  "event-new": "New event",
  "event-detail": "Event details",
  "my-bookings": "My bookings",
  "not-found": "Not found",
};

function setTitleForRoute(name: unknown) {
  const key = typeof name === "string" ? name : "";
  const label = ROUTE_TITLES[key] ?? "Campus Events";
  document.title = label === "Campus Events" ? label : `${label} · Campus Events`;
}

watch(
  () => route.fullPath,
  async () => {
    setTitleForRoute(route.name);
    await router.isReady();

    for (let i = 0; i < 6; i++) {
      await nextTick();
      const heading = document.querySelector<HTMLElement>("main h1");
      if (heading) {
        if (!heading.hasAttribute("tabindex")) {
          heading.setAttribute("tabindex", "-1");
        }
        heading.focus({ preventScroll: true });
        if (document.activeElement === heading) {
          break;
        }
      }
      await new Promise<void>(resolve => setTimeout(resolve, 10));
    }
  },
  { immediate: true },
);

function logout() {
  auth.logout();
  bookings.clear();
  router.push("/");
}
</script>

<template>
  <a href="#main" class="skip-link">Skip to main content</a>
  <header class="top">
    <nav>
      <RouterLink to="/" class="brand">Campus Events</RouterLink>
      <RouterLink v-if="isLoggedIn" to="/my-bookings">My bookings<span v-if="totalSeats"> ({{ totalSeats }})</span></RouterLink>
      <RouterLink v-if="isOrganiser" to="/events/new">New event</RouterLink>
    </nav>
    <div class="user">
      <template v-if="isLoggedIn">
        <span>{{ user?.name }}</span>
        <button class="secondary" @click="logout">Log out</button>
      </template>
      <RouterLink v-else to="/login">Log in</RouterLink>
    </div>
  </header>
  <main id="main" tabindex="-1">
    <RouterView />
  </main>
  <NotificationToasts />
</template>

<style scoped>
.skip-link {
  position: absolute;
  left: -9999px;
  top: 0;
  background: #f7df1e;
  color: #111827;
  padding: 8px 12px;
  font-weight: 700;
  z-index: 100;
}
.skip-link:focus {
  left: 12px;
  top: 12px;
}
.top { background: #1b1b1f; color: white; padding: 12px 16px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
nav { display: flex; gap: 16px; align-items: center; }
nav a, .user a { color: #e5e7eb; text-decoration: none; }
nav a.router-link-exact-active { color: #f7df1e; }
.brand { font-weight: 700; font-size: 1.1rem; }
.user { display: flex; gap: 12px; align-items: center; }
.secondary { background: #374151; }
</style>