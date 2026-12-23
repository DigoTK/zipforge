// Identify the filesystem view under a mouse release. No files are staged
// in the shell and no action is taken on the target window.
#define NOMINMAX
#include <windows.h>
#include <shlobj.h>
#include <shlguid.h>
#include <exdisp.h>
#include <shldisp.h>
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

static HWND ancestor_with_class(HWND hit, HWND root, const wchar_t* name) {
    for (HWND w = hit; w && w != root; w = GetParent(w)) {
        if (has_class(w, name)) return w;
    }
    return nullptr;
}

// Explorer's automation object remains available even when the shell view
// cannot marshal IFolderView or IPersistFolder2 across processes.
static std::wstring document_path(IWebBrowser2* web) {
    ComPtr<IDispatch> document;
    ComPtr<IShellFolderViewDual> dual;
    ComPtr<Folder> folder;
    ComPtr<Folder2> folder2;
    ComPtr<FolderItem> item;
    BSTR raw = nullptr;
    if (FAILED(web->get_Document(&document)) || !document || FAILED(document.As(&dual)) ||
        FAILED(dual->get_Folder(&folder)) || !folder || FAILED(folder.As(&folder2)) ||
        FAILED(folder2->get_Self(&item)) || !item || FAILED(item->get_Path(&raw)) || !raw) return {};
    std::wstring path(raw, SysStringLen(raw));
    SysFreeString(raw);
    return path;
}

static std::wstring shell_path(IShellView* view) {
    ComPtr<IFolderView> folders;
    ComPtr<IPersistFolder2> folder;
    PIDLIST_ABSOLUTE pidl = nullptr;
    if (FAILED(view->QueryInterface(IID_PPV_ARGS(&folders))) ||
        FAILED(folders->GetFolder(IID_PPV_ARGS(&folder))) ||
        FAILED(folder->GetCurFolder(&pidl)) || !pidl) return {};
    PWSTR path = nullptr;
    const HRESULT hr = SHGetNameFromIDList(pidl, SIGDN_FILESYSPATH, &path);
    CoTaskMemFree(pidl);
    if (FAILED(hr) || !path) return {};
    std::wstring result(path);
    CoTaskMemFree(path);
    return result;
}

static std::wstring view_path(HWND hit) {
    HWND root = GetAncestor(hit, GA_ROOT);
    const HWND content = ancestor_with_class(hit, root, L"SHELLDLL_DefView");
    if (has_class(root, L"WorkerW") || has_class(root, L"Progman")) {
        if (!content) return {};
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
    int matches = 0;
    ComPtr<IWebBrowser2> candidate;
    const HWND tab = ancestor_with_class(hit, root, L"ShellTabWindowClass");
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

        ++matches;
        // Tabs share a frame. Prefer a matching visible view or tab. Do not
        // resolve a frame alone if it exposes multiple documents.
        ComPtr<IServiceProvider> services;
        ComPtr<IShellBrowser> browser;
        ComPtr<IShellView> view;
        if (SUCCEEDED(dispatch.As(&services)) &&
            SUCCEEDED(services->QueryService(SID_STopLevelBrowser, IID_PPV_ARGS(&browser))) && browser) {
            HWND view_hwnd = nullptr, browser_hwnd = nullptr;
            if (SUCCEEDED(browser->QueryActiveShellView(&view)) && view &&
                SUCCEEDED(view->GetWindow(&view_hwnd)) && view_hwnd) {
                if (!IsWindowVisible(view_hwnd) || (hit != view_hwnd && !IsChild(view_hwnd, hit)))
                    continue;
                auto path = shell_path(view.Get());
                return path.empty() ? document_path(web.Get()) : path;
            }
            if (content && tab && SUCCEEDED(browser->GetWindow(&browser_hwnd)) && browser_hwnd == tab)
                return document_path(web.Get());
        }
        if (content) candidate = web;
    }
    return matches == 1 && candidate ? document_path(candidate.Get()) : std::wstring{};
}

static std::wstring folder_under_point(POINT point) {
    const HWND hit = WindowFromPhysicalPoint(point);
    if (!hit) return {};
    auto base = view_path(hit);
    if (base.empty()) return {};

    // The view is already verified. UI Automation refines a drop over an
    // item, but empty space need not implement a specific list control type.
    ComPtr<IUIAutomation> automation;
    ComPtr<IUIAutomationElement> element;
    ComPtr<IUIAutomationTreeWalker> walker;
    if (FAILED(CoCreateInstance(__uuidof(CUIAutomation), nullptr, CLSCTX_INPROC_SERVER,
                                IID_PPV_ARGS(&automation))) ||
        FAILED(automation->ElementFromPoint(point, &element)) ||
        FAILED(automation->get_ControlViewWalker(&walker))) return base;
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
            const auto child = base + (base.back() == L'\\' ? L"" : L"\\") + name;
            const DWORD attr = GetFileAttributesW(child.c_str());
            if (attr == INVALID_FILE_ATTRIBUTES) return {};
            return (attr & FILE_ATTRIBUTE_DIRECTORY) ? child : base;
        }
        if (type == UIA_HeaderControlTypeId || type == UIA_HeaderItemControlTypeId ||
            type == UIA_ScrollBarControlTypeId || type == UIA_TreeControlTypeId ||
            type == UIA_TreeItemControlTypeId) return {};
        if (type == UIA_WindowControlTypeId) break;
        ComPtr<IUIAutomationElement> parent;
        if (FAILED(walker->GetParentElement(element.Get(), &parent))) break;
        element = parent;
    }
    return base;
}

extern "C" int zf_folder_at(int x, int y, wchar_t* dest, unsigned len) {
    HRESULT hr = CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);
    if (FAILED(hr) && hr != RPC_E_CHANGED_MODE) return 0;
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
    if (SUCCEEDED(hr)) CoUninitialize();
    return written;
}
