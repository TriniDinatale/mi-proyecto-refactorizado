def cotizair_runtime_config(request):
    from django.conf import settings

    api_base = getattr(settings, "API_BASE_URL", "http://127.0.0.1:8000").rstrip("/")
    api_root = getattr(settings, "API_ROOT_URL", f"{api_base}/api").rstrip("/")

    return {
        "COTIZAIR_API_BASE_URL": api_base,
        "COTIZAIR_API_ROOT_URL": api_root,
    }
