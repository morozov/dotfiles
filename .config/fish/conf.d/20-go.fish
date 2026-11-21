if type -q go
    set -l gopath $HOME/.local/share/go

    set -l env (go env GOPATH GOROOT)
    if test "$env[1]" != $gopath
        go env -w GOPATH=$gopath
    end
    set -x GOROOT $env[2]

    fish_add_path --append $gopath/bin
end
