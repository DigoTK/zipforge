// Identify the filesystem view under a mouse release. No files are staged
// in the shell and no action is taken on the target window.
#define NOMINMAX
#include <windows.h>
#include <shlobj.h>
#include <shlguid.h>
#include <exdisp.h>
#include <servprov.h>
#include <UIAutomation.h>
#include <wrl/client.h>
#include <string>

using Microsoft::WRL::ComPtr;

extern "C" int zf_drop_point(int* x, int* y) {
    POINT p{};
    if (!GetPhysicalCursorPos(&p)) return 0;
    *x = p.x;
    *y = p.y;
    return 1;
}

static bool has_class(HWND hwnd, const wchar_t* name) {
    wchar_t buf[128]{};
    return GetClassNameW(hwnd, buf, 128) && !lstrcmpiW(buf, name);
}

static std::wstring view_path(HWND hit) {
    HWND root = GetAncestor(hit, GA_ROOT);
    if (has_class(root, L"WorkerW") || has_class(root, L"Progman")) {
        if (!has_class(hit, L"SysListView32") || !has_class(GetParent(hit), L"SHELLDLL_DefView"))
            return {};
        PWSTR path = nullptr;
        if (FAILED(SHGetKnownFolderPath(FOLDERID_Desktop, 0, nullptr, &path))) return {};
        std::wstring desktop(path);
        CoTaskMemFree(path);
        return desktop;
    }
    if (!has_class(root, L"CabinetWClass") && !has_class(root, L"ExploreWClass")) return {};

    ComPtr<IShellWindows> windows;
    if (FAILED(CoCreateInstance(CLSID_ShellWindows, nullptr, CLSCTX_ALL, IID_PPV_ARGS(&windows)))) return {};
    long count = 0;
    windows->get_Count(&count);
    for (long i = 0; i < count; ++i) {
        VARIANT index{};
        index.vt = VT_I4;
        index.lVal = i;
        ComPtr<IDispatch> dispatch;
        ComPtr<IWebBrowser2> web;
        SHANDLE_PTR hwnd = 0;
        if (FAILED(windows->Item(index, &dispatch)) || !dispatch ||
            FAILED(dispatch.As(&web)) || FAILED(web->get_HWND(&hwnd)) ||
            reinterpret_cast<HWND>(hwnd) != root) continue;

        // Tabs can share the same frame. Only accept the actual view at the point.
        ComPtr<IServiceProvider> services;
        ComPtr<IShellBrowser> browser;
        ComPtr<IShellView> view;
        HWND view_hwnd = nullptr;
        if (FAILED(dispatch.As(&services)) ||
            FAILED(services->QueryService(SID_STopLevelBrowser, IID_PPV_ARGS(&browser))) ||
            FAILED(browser->QueryActiveShellView(&view)) || !view ||
            FAILED(view->GetWindow(&view_hwnd)) || !IsWindowVisible(view_hwnd) ||
            (hit != view_hwnd && !IsChild(view_hwnd, hit))) continue;
        ComPtr<IFolderView> folders;
        ComPtr<IPersistFolder2> folder;
        PIDLIST_ABSOLUTE pidl = nullptr;
        if (FAILED(view.As(&folders)) || FAILED(folders->GetFolder(IID_PPV_ARGS(&folder))) ||
            FAILED(folder->GetCurFolder(&pidl)) || !pidl) continue;
        PWSTR path = nullptr;
        const HRESULT hr = SHGetNameFromIDList(pidl, SIGDN_FILESYSPATH, &path);
        CoTaskMemFree(pidl);
        if (FAILED(hr) || !path) continue;
        std::wstring result(path);
        CoTaskMemFree(path);
        return result;
    }
    return {};
}

static std::wstring folder_under_point(POINT point) {
    const HWND hit = WindowFromPhysicalPoint(point);
    if (!hit) return {};
    auto base = view_path(hit);
    if (base.empty()) return {};

    // A drop over a folder icon targets the child. For ambiguous shell items
    // return no path so the user can choose a destination explicitly.
    ComPtr<IUIAutomation> automation;
    ComPtr<IUIAutomationElement> element;
    ComPtr<IUIAutomationTreeWalker> walker;
    if (FAILED(CoCreateInstance(__uuidof(CUIAutomation), nullptr, CLSCTX_INPROC_SERVER,
                                IID_PPV_ARGS(&automation))) ||
        FAILED(automation->ElementFromPoint(point, &element)) ||
        FAILED(automation->get_ControlViewWalker(&walker))) return {};
    for (int i = 0; i < 8 && element; ++i) {
        CONTROLTYPEID type = 0;
        if (FAILED(element->get_CurrentControlType(&type))) return {};
        if (type == UIA_ListControlTypeId || type == UIA_DataGridControlTypeId) return base;
        if (type == UIA_ListItemControlTypeId || type == UIA_DataItemControlTypeId) {
            BSTR raw = nullptr;
            if (FAILED(element->get_CurrentName(&raw)) || !raw) return {};
            std::wstring name(raw, SysStringLen(raw));
            SysFreeString(raw);
            if (name.empty() || name == L"." || name == L".." ||
                name.find_first_of(L"\\/:*?\"<>|") != std::wstring::npos ||
                name.find(L'\0') != std::wstring::npos) return {};
            if (base.back() != L'\\') base += L'\\';
            base += name;
            const DWORD attr = GetFileAttributesW(base.c_str());
            if (attr == INVALID_FILE_ATTRIBUTES || !(attr & FILE_ATTRIBUTE_DIRECTORY)) return {};
            return base;
        }
        if (type == UIA_WindowControlTypeId || type == UIA_HeaderControlTypeId ||
            type == UIA_ScrollBarControlTypeId) break;
        ComPtr<IUIAutomationElement> parent;
        if (FAILED(walker->GetParentElement(element.Get(), &parent))) break;
        element = parent;
    }
    return {};
}

extern "C" int zf_folder_at(int x, int y, wchar_t* dest, unsigned len) {
    HRESULT hr = CoInitializeEx(nullptr, COINIT_MULTITHREADED);
    if (FAILED(hr)) return 0;
    int written = 0;
    try {
        auto result = folder_under_point({ x, y });
        if (!result.empty() && result.size() < len) {
            result.copy(dest, result.size());
            written = static_cast<int>(result.size());
        }
    } catch (...) {
        // Never unwind a native exception into Rust.
    }
    CoUninitialize();
    return written;
}
